// called through the module object so it can be replaced (tests)
import child_process from 'child_process'
import path from 'path'
import fse from 'fs-extra'
import clc from 'cli-color'
import which from 'which'
import extend from 'extend'
const npm = which.sync('npm')

import {coreUtils, config} from '../index.js'
import {createRequire} from 'module'
const require = createRequire(import.meta.url)

function isDirectory(dir) {
  try {
    return fse.lstatSync(dir).isDirectory()
  } catch {
    return false
  }
}

// a plugin's abe.json: what it adds to the back office (menu...)
function readManifest(file) {
  try {
    return fse.readJsonSync(file)
  } catch {
    return {}
  }
}

/**
 * A file of a plugin's public folder, as its address under
 * /abecms/plugins/<id>/; null when the path could leave the folder (..,
 * an absolute path, an address, a backslash).
 */
export function publicUrl(pluginId, file) {
  if (typeof file !== 'string' || file === '') return null
  if (/^[a-z][a-z0-9+.-]*:|^\/|\\/i.test(file)) return null
  if (file.split('/').some((segment) => segment === '..' || segment === '.'))
    return null
  return `/abecms/plugins/${encodeURIComponent(pluginId)}/${file
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`
}

// the field types of the post editor, which a plugin cannot take over
const CORE_FIELD_TYPES = new Set([
  'text',
  'textarea',
  'rich',
  'link',
  'image',
  'file',
  'date',
  'checkbox',
  'radio',
  'source',
  'plugin',
  'import',
  'data',
  'each',
])

function menuItem(entry, pluginId) {
  if (entry == null || typeof entry !== 'object') return null
  const label = typeof entry.label === 'string' ? entry.label.trim() : ''
  const href = typeof entry.href === 'string' ? entry.href.trim() : ''
  if (label === '' || !/^\/abe\/[^/]/.test(href)) {
    console.log(
      clc.yellow('[ abe ]'),
      `plugin ${pluginId}: a menu entry needs a label and an href in /abe/`,
    )
    return null
  }
  return {
    label,
    href,
    icon: typeof entry.icon === 'string' ? entry.icon : 'plug',
    section: typeof entry.section === 'string' ? entry.section : 'Plugins',
    plugin: pluginId,
  }
}

let singleton = Symbol()
let singletonEnforcer = Symbol()

class Plugins {
  constructor(enforcer) {
    if (enforcer != singletonEnforcer)
      throw 'Cannot construct Plugins singleton'
    this.pluginsDir = path.join(config.root, 'node_modules') + path.sep
    this.scriptsDir = path.join(config.root, 'scripts') + path.sep
    this._plugins = []

    // Plugins
    if (config.plugins && Array.isArray(config.plugins)) {
      Array.prototype.forEach.call(config.plugins, (pluginEntry) => {
        const plugin = this.getPluginConfig(this.pluginsDir, pluginEntry)
        this._plugins.push(plugin)
      })
    }

    // Scripts
    try {
      var directoryScripts = fse.lstatSync(this.scriptsDir)
      if (directoryScripts.isDirectory()) {
        this._scripts = coreUtils.file.getFoldersSync(this.scriptsDir, false)
        Array.prototype.forEach.call(this._scripts, (scriptEntry) => {
          const name = scriptEntry.path.replace(this.scriptsDir, '')
          const script = this.getPluginConfig(this.scriptsDir, name)
          this._plugins.push(script)
        })
      }
    } catch (e) {}
  }

  static get instance() {
    if (!this[singleton]) {
      this[singleton] = new Plugins(singletonEnforcer)
    }
    return this[singleton]
  }

  getPluginConfig(dir, entry) {
    // remove npm version if any
    let pluginId = entry.split('@')[0]

    // remove github version if any
    pluginId = pluginId.split('#')[0]

    // remove github path if any
    pluginId = path.basename(pluginId)

    let plugHook = path.join(dir, pluginId, config.hooks.url, 'hooks.js')
    let plugCustom = path.join(dir, pluginId, 'custom')
    let plugPartials = path.join(dir, pluginId, 'partials')
    let plugTemplates = path.join(dir, pluginId, 'templates')
    let plugProcess = path.join(dir, pluginId, 'process')
    let plugRoutes = path.join(dir, pluginId, 'routes')
    let plugPublic = path.join(dir, pluginId, 'public')
    let plugin = {
      id: pluginId,
      root: path.join(dir, pluginId),
      manifest: readManifest(path.join(dir, pluginId, 'abe.json')),
      public: null,
      hooks: null,
      partials: null,
      templates: null,
      process: null,
      routes: null,
      custom: null,
    }

    try {
      var fileHook = fse.lstatSync(plugHook)
      if (fileHook.isFile()) {
        try {
          delete require.cache[require.resolve(plugHook)]
          var h = require(plugHook)
        } catch (e) {
          console.log(e.stack)
        }
        plugin.hooks = h.default
      }
    } catch (e) {
      plugin.hooks = null
    }

    if (isDirectory(plugPublic)) plugin.public = plugPublic

    try {
      var directoryCustom = fse.lstatSync(plugCustom)
      if (directoryCustom.isDirectory()) {
        plugin.custom = plugCustom
      }
    } catch (e) {
      plugin.custom = null
    }

    try {
      var directoryPartials = fse.lstatSync(plugPartials)
      if (directoryPartials.isDirectory()) {
        plugin.partials = plugPartials
      }
    } catch (e) {
      plugin.partials = null
    }

    try {
      var directoryTemplates = fse.lstatSync(plugTemplates)
      if (directoryTemplates.isDirectory()) {
        plugin.templates = plugTemplates
      }
    } catch (e) {
      plugin.templates = null
    }

    try {
      var directoryProcess = fse.lstatSync(plugProcess)
      if (directoryProcess.isDirectory()) {
        plugin.process = {}
        let processFiles = coreUtils.file.getFilesSync(plugProcess, false)
        Array.prototype.forEach.call(processFiles, (processFile) => {
          plugin.process[path.basename(processFile, '.js')] = processFile
        })
      }
    } catch (e) {
      plugin.process = null
    }

    try {
      var directoryRoute = fse.lstatSync(plugRoutes)
      if (directoryRoute.isDirectory()) {
        plugin.routes = {}

        var gets = path.join(plugRoutes, 'get')
        try {
          var directoryGets = fse.lstatSync(gets)
          if (directoryGets.isDirectory()) {
            let routesGet = []
            let routePaths = coreUtils.file.getFilesSync(gets, false)
            Array.prototype.forEach.call(routePaths, (route) => {
              let pathUrl = `/abe/plugin/${pluginId}/${path.basename(
                route,
                '.js',
              )}*`
              let routeObject = {path: route, routePath: pathUrl, pluginId}
              routesGet.push(routeObject)
            })
            plugin.routes.get = routesGet
          }
        } catch (e) {
          plugin.routes.get = null
        }
        try {
          let posts = path.join(plugRoutes, 'post')
          let directoryPosts = fse.lstatSync(posts)
          if (directoryPosts.isDirectory()) {
            let routesPost = []
            let routePaths = coreUtils.file.getFilesSync(posts, false)
            Array.prototype.forEach.call(routePaths, (route) => {
              let pathUrl = `/abe/plugin/${pluginId}/${path.basename(
                route,
                '.js',
              )}*`
              let routeObject = {path: route, routePath: pathUrl, pluginId}
              routesPost.push(routeObject)
            })
            plugin.routes.post = routesPost
          }
        } catch (e) {
          plugin.routes.post = null
        }
      }
    } catch (e) {
      plugin.routes = null
    }

    return plugin
  }

  getProcess(fn) {
    var proc = null
    if (typeof this._plugins !== 'undefined' && this._plugins !== null) {
      Array.prototype.forEach.call(this._plugins, (plugin) => {
        if (
          typeof plugin.process !== 'undefined' &&
          plugin.process !== null &&
          typeof plugin.process[fn] !== 'undefined' &&
          plugin.process[fn] !== null
        ) {
          proc = plugin.process[fn]
        }
      })
    }

    return proc
  }

  hooks() {
    if (arguments.length > 0) {
      var args = [].slice.call(arguments)
      var fn = args.shift()

      if (this._plugins != null) {
        Array.prototype.forEach.call(this._plugins, (plugin) => {
          if (plugin.hooks != null && plugin.hooks[fn] != null) {
            args[0] = plugin.hooks[fn].apply(this, args)
          }
        })
      }
    } else {
      args = ['']
    }

    return args[0]
  }

  /**
   * The plugins' public folders, served at /abecms/plugins/<id>/:
   * [{id, dir}].
   */
  getPublicDirs() {
    return this._plugins
      .filter((plugin) => plugin.public != null)
      .map((plugin) => ({id: plugin.id, dir: plugin.public}))
  }

  /**
   * The menu entries the plugins declare in their abe.json, grouped by
   * section in the order they come: [{title, items: [{label, href, icon,
   * plugin}]}]. An entry must point into the back office (/abe/...).
   */
  getMenu() {
    const sections = []
    this._plugins.forEach((plugin) => {
      const entries = plugin.manifest && plugin.manifest.menu
      if (!Array.isArray(entries)) return
      entries.forEach((entry) => {
        const item = menuItem(entry, plugin.id)
        if (item == null) return
        let section = sections.find((s) => s.title === item.section)
        if (section == null) {
          section = {title: item.section, items: []}
          sections.push(section)
        }
        delete item.section
        section.items.push(item)
      })
    })
    return sections
  }

  /**
   * The field types the plugins add to the post editor, declared in their
   * abe.json as {"fields": {"code": "code-field.js"}}: a tag of that type
   * is edited by the module, a file of the plugin's public folder.
   * Map of type => {plugin, module}; the first plugin to declare a type
   * keeps it.
   */
  getFieldTypes() {
    const types = new Map()
    this._plugins.forEach((plugin) => {
      const fields = plugin.manifest && plugin.manifest.fields
      if (fields == null || typeof fields !== 'object') return
      Object.entries(fields).forEach(([type, file]) => {
        const module = plugin.public != null ? publicUrl(plugin.id, file) : null
        let problem = null
        if (!/^[a-z][a-z0-9-]*$/.test(type)) problem = 'is not a valid name'
        else if (CORE_FIELD_TYPES.has(type)) problem = 'is a core type'
        else if (types.has(type))
          problem = `is already added by ${types.get(type).plugin}`
        else if (module == null)
          problem = "needs a module in the plugin's public folder"
        if (problem != null) {
          console.log(
            clc.yellow('[ abe ]'),
            `plugin ${plugin.id}: the field type "${type}" ${problem}`,
          )
          return
        }
        types.set(type, {plugin: plugin.id, module})
      })
    })
    return types
  }

  /**
   * The menu-addons.html partials left from older versions, which the
   * menu no longer prints (a plugin declares its entries in its
   * abe.json), for a warning at start: the site's, in
   * config.custom, and the plugins', in custom/ or partials/.
   */
  getMenuAddons() {
    const dirs = []
    if (config.custom) dirs.push(path.join(config.root, config.custom))
    this._plugins.forEach((plugin) => {
      if (plugin.custom != null) dirs.push(plugin.custom)
      if (plugin.partials != null) dirs.push(plugin.partials)
    })
    return dirs
      .map((dir) => path.join(dir, 'menu-addons.html'))
      .filter((file) => {
        try {
          return fse.statSync(file).isFile()
        } catch {
          return false
        }
      })
  }

  getPartials() {
    var partials = []
    Array.prototype.forEach.call(this._plugins, (plugin) => {
      if (typeof plugin.partials !== 'undefined' && plugin.partials !== null) {
        partials.push(plugin.partials)
      }
    })

    return partials
  }

  getCustoms() {
    var customs = []
    Array.prototype.forEach.call(this._plugins, (plugin) => {
      if (typeof plugin.custom !== 'undefined' && plugin.custom !== null) {
        customs.push(plugin.custom)
      }
    })

    return customs
  }

  getRoutes() {
    var routes = []
    Array.prototype.forEach.call(this._plugins, (plugin) => {
      if (typeof plugin.routes !== 'undefined' && plugin.routes !== null) {
        routes = routes.concat(plugin.routes)
      }
    })

    return routes
  }

  removePlugin(plugin) {
    let pluginName = plugin.split('@')[0]
    pluginName = pluginName.split('#')[0]
    if (config.localConfigExist()) {
      let json = config.getLocalConfig()
      if (typeof json.plugins !== 'undefined' && json.plugins !== null) {
        Array.prototype.forEach.call(json.plugins, (plugged, index) => {
          if (
            pluginName === path.basename(plugged.split('@')[0].split('#')[0])
          ) {
            json.plugins.splice(index, 1)
            config.save(json)
          }
        })
      }
    }
  }

  updateScripts() {
    this._plugins.length = 0
    this._scripts.length = 0

    // Plugins
    if (config.plugins && Array.isArray(config.plugins)) {
      Array.prototype.forEach.call(config.plugins, (pluginEntry) => {
        const plugin = this.getPluginConfig(this.pluginsDir, pluginEntry)
        this._plugins.push(plugin)
      })
    }

    // Scripts
    try {
      var directoryScripts = fse.lstatSync(this.scriptsDir)
      if (directoryScripts.isDirectory()) {
        this._scripts = coreUtils.file.getFoldersSync(this.scriptsDir, false)
        Array.prototype.forEach.call(this._scripts, (scriptEntry) => {
          const name = scriptEntry.path.replace(this.scriptsDir, '')
          const script = this.getPluginConfig(this.scriptsDir, name)
          this._plugins.push(script)
        })
      }
    } catch (e) {}
  }

  updatePlugin(plugin) {
    let json = {}
    let createLocalConfig = true
    let pluginName = plugin.split('@')[0]
    pluginName = pluginName.split('#')[0]
    const pluginIdArray = pluginName.split('/')
    const pluginId = pluginIdArray[pluginIdArray.length - 1]

    if (config.localConfigExist()) {
      json = config.getLocalConfig()
      createLocalConfig = false
    }

    if (typeof json.plugins === 'undefined' || json.plugins === null) {
      json.plugins = [plugin]
    } else {
      var found = false
      Array.prototype.forEach.call(json.plugins, (plugged, index) => {
        if (pluginName === plugged.split('@')[0].split('#')[0]) {
          json.plugins[index] = plugin
          found = true
        }
      })
      if (!found) {
        json.plugins.push(plugin)
      }
    }

    if (createLocalConfig) {
      console.log(
        clc.green('[ Hint ]'),
        'creating a local config abe.json with your plugin definition',
        clc.cyan.underline(
          'https://github.com/abecms/abecms/blob/master/docs/abe-config.md',
        ),
      )
    }

    try {
      var stat = fse.lstatSync(path.join(this.pluginsDir, pluginId, 'abe.json'))

      if (stat.isFile()) {
        const pluginDefaultConfig = fse.readJsonSync(
          path.join(this.pluginsDir, pluginId, 'abe.json'),
        )
        extend(true, pluginDefaultConfig, json)
        json = pluginDefaultConfig
      }
    } catch (e) {}

    config.save(json)
  }

  uninstall(dir, plugin) {
    if (plugin !== null) {
      this.remove(dir, plugin).then(function () {
        return 0
      })
    } else {
      console.log(clc.cyan('no plugin with this name found'))

      return 0
    }
  }

  install(dir, plugin = null) {
    if (plugin !== null) {
      this.add(dir, plugin).then(function () {
        return 0
      })
    } else {
      if (config.plugins && Array.isArray(config.plugins)) {
        var ps = []
        Array.prototype.forEach.call(config.plugins, (plugin) => {
          ps.push(this.add(dir, plugin))
        })

        Promise.all(ps).then(function () {
          return 0
        })
      } else {
        console.log(clc.cyan('no plugin found'))

        return 0
      }
    }
  }

  remove(dir, plugin) {
    var p = new Promise((resolve) => {
      try {
        console.log(clc.green('spawn'), clc.cyan('npm uninstall ' + plugin))
        // const npmUninstall = child_process.spawn('npm', ['uninstall', pluginDir]);
        const npmUninstall = child_process.spawn(
          npm,
          ['uninstall', '--save', plugin],
          {
            cwd: dir,
          },
        )

        npmUninstall.stdout.on('data', (data) => {
          console.log('' + data)
        })

        npmUninstall.stderr.on('data', (data) => {
          console.log('' + data)
        })

        npmUninstall.on('close', (code) => {
          console.log(clc.cyan('child process exited with code'), code)

          if (code == 0) {
            this.removePlugin(plugin)
          }

          resolve()
        })

        npmUninstall.on('error', (err) => {
          console.log(clc.red('cannot uninstall npm dependencies for'), dir)
          console.log(err)
          resolve(err)
        })
      } catch (err) {
        console.log(clc.cyan('uninstall'), err)
        resolve(err)
      }
    })

    return p
  }

  add(dir, plugin) {
    var p = new Promise((resolve) => {
      try {
        console.log(clc.green('spawn'), clc.cyan('npm install ' + plugin))

        const npmPackage = child_process.spawn(npm, [
          'init',
          '--force',
          {cwd: dir},
        ])

        npmPackage.on('close', (code) => {
          const npmInstall = child_process.spawn(npm, [
            'install',
            '--save --prefix ' + dir,
            plugin,
          ])

          npmInstall.stdout.on('data', (data) => {
            console.log('' + data)
          })

          npmInstall.stderr.on('data', (data) => {
            console.log('' + data)
          })

          npmInstall.on('close', (code) => {
            console.log(clc.cyan('child process exited with code'), code)

            if (code == 0) {
              this.updatePlugin(plugin)
            }

            resolve()
          })

          npmInstall.on('error', (err) => {
            console.log(clc.red('cannot install npm dependencies for'), dir)
            console.log(err)
            resolve(err)
          })
        })

        npmPackage.on('error', (err) => {
          console.log(clc.red('cannot create the package.json file'), dir)
          console.log(err)
          resolve(err)
        })
      } catch (err) {
        console.log(clc.cyan('install'), err)
        resolve(err)
      }
    })

    return p
  }
}

export default Plugins

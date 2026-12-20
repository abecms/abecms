import pkg from '../../../package.json' with {type: 'json'}
import fs from 'fs'
import path from 'path'

import {abeExtend, config, Handlebars} from '../../cli/index.js'

const view = path.join(import.meta.dirname, '../views/plugin-page.html')
let template = null

// a file of the plugin's public folder, as its address under
// /abecms/plugins/<id>/; null when the path could leave the folder
function publicUrl(pluginId, file) {
  if (typeof file !== 'string' || file === '') return null
  if (/^[a-z][a-z0-9+.-]*:|^\/|\\/i.test(file)) return null
  if (file.split('/').some((segment) => segment === '..' || segment === '.'))
    return null
  return `/abecms/plugins/${encodeURIComponent(pluginId)}/${file
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`
}

function assetUrl(pluginId, file, what) {
  const url = publicUrl(pluginId, file)
  if (url == null)
    throw new Error(
      `plugin ${pluginId}: ${what} must be a path in the plugin's public folder`,
    )
  return url
}

/**
 * The data of a back office page drawn by a plugin. Exported for the tests.
 */
export function pageData(pluginId, req, res, options = {}) {
  const hasPublic = abeExtend.plugins.instance
    .getPublicDirs()
    .some((plugin) => plugin.id === pluginId)
  if ((options.module || options.styles) && !hasPublic)
    throw new Error(`plugin ${pluginId}: it has no public folder`)

  const user = res.user
    ? {name: res.user.name, username: res.user.username, role: res.user.role}
    : null

  return {
    page: {
      title: typeof options.title === 'string' ? options.title : '',
      html: typeof options.html === 'string' ? options.html : '',
      full: options.full === true,
      module: options.module
        ? assetUrl(pluginId, options.module, 'module')
        : null,
      styles: (options.styles || []).map((style) =>
        assetUrl(pluginId, style, 'a style'),
      ),
      props: options.props ?? {},
      context: {
        plugin: {id: pluginId, base: `/abecms/plugins/${pluginId}/`},
        user,
      },
    },
    currentPath: req.path,
    user: res.user,
    csrfToken: res.locals.csrfToken,
    config,
    manager: {config: JSON.stringify(config)},
    abeVersion: pkg.version,
  }
}

/**
 * Middleware of a plugin's routes: res.adminPage(options) answers with a
 * back office page (menu, header, styles, CSP nonce) around what the plugin
 * draws. Options, all optional:
 *   title    the page's heading
 *   html     markup put in the page as it is (the plugin's own, trusted)
 *   module   a JS module of the plugin's public folder, whose
 *            mount(element, abe) draws the page (docs/plugins.md)
 *   props    JSON data given to mount
 *   styles   CSS files of the plugin's public folder
 *   full     true: the page takes the whole width, with no margin
 */
export function adminPage(pluginId) {
  return function (req, res, next) {
    res.adminPage = function (options) {
      if (template == null || process.env.NODE_ENV !== 'production')
        template = Handlebars.compile(fs.readFileSync(view, 'utf8'))
      res.send(template(pageData(pluginId, req, res, options)))
    }
    next()
  }
}

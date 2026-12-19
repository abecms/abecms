//import Handlebars from 'handlebars'
import fs from 'fs'
import events from 'events'
import path from 'path'
import chokidar from 'chokidar'
import express from 'express'
import bodyParser from 'body-parser'
import tinylr from 'tiny-lr'
import clc from 'cli-color'
import {
  coreUtils,
  cmsData,
  config,
  cmsTemplates,
  cmsReference,
  cmsMedia,
  cmsOperations,
  abeExtend,
  User,
} from '../../index.js'

// Caches rebuilt from the site files. Each has a version in the shared
// store: an instance that changes what a cache is built from bumps it, and
// every instance rebuilds its copy before its next request (sync()).
const CACHES = ['posts', 'structure', 'references', 'thumbs']

// a process lock outlives a crashed instance for this long at most
const PROCESS_LOCK_TTL = 60 * 60 * 1000

let singleton = Symbol()
let singletonEnforcer = Symbol()

class Manager {
  constructor(enforcer) {
    if (enforcer != singletonEnforcer) throw 'Cannot construct Json singleton'
  }

  static get instance() {
    if (!this[singleton]) {
      this[singleton] = new Manager(singletonEnforcer)
    }
    return this[singleton]
  }

  async init() {
    this.events = {}
    this._versions = {}
    for (const name of CACHES) {
      this._versions[name] = coreUtils.shared.version(name)
    }
    this._listStale = false
    this._syncing = null

    // Compatibility for abe version < 3.2.
    // It's possible to reference html from any directory
    if (process.env.ABE_TEMPLATES_PATH) {
      this.pathTemplates = path.join(
        config.root,
        process.env.ABE_TEMPLATES_PATH,
      )
      this.pathPartials = path.join(this.pathTemplates, 'partials')
    } else if (
      config.themes != null &&
      coreUtils.file.exist(
        path.join(
          config.root,
          config.themes.path,
          config.themes.name,
          config.themes.templates.path,
        ),
      )
    ) {
      this.pathTemplates = path.join(
        config.root,
        config.themes.path,
        config.themes.name,
        config.themes.templates.path,
      )
      this.pathPartials = path.join(
        config.root,
        config.themes.path,
        config.themes.name,
        config.themes.partials.path,
      )
    } else {
      // did the users of the versions < 3.2 overriden the default templates path or partials path ?
      if (config.templates != null && config.templates.url != null) {
        this.pathTemplates = path.join(config.root, config.templates.url)
      } else {
        this.pathTemplates = path.join(config.root, 'templates')
      }
      if (config.partials != null) {
        this.pathPartials = path.join(config.root, config.partials)
      } else {
        this.pathPartials = path.join(config.root, 'partials')
      }
    }

    this.pathAssets = this.pathTemplates
    if (process.env.ABE_ASSETS_PATH) {
      this.pathAssets = path.join(config.root, process.env.ABE_ASSETS_PATH)
    }
    this.pathPublish = path.join(config.root, config.publish.url)
    if (process.env.ABE_DESTINATION_PATH) {
      this.pathPublish = path.join(
        config.root,
        process.env.ABE_DESTINATION_PATH,
      )
    }

    // config.data.url was the config prior to v3.7.0
    if (process.env.ABE_JSON_PATH) {
      this.pathData = path.join(config.root, process.env.ABE_JSON_PATH)
    } else if (config.data.url != null) {
      this.pathData = path.join(config.root, config.data.url)
    } else if (coreUtils.file.exist(path.join(config.root, config.data.path))) {
      this.pathData = path.join(config.root, config.data.path)
    } else {
      this.pathData = path.join(config.root, 'data')
    }

    this.pathTemplates = this.pathTemplates.replace(/\/$/, '')
    this.pathPartials = this.pathPartials.replace(/\/$/, '')
    this.pathAssets = this.pathAssets.replace(/\/$/, '')
    this.pathPublish = this.pathPublish.replace(/\/$/, '')
    this.pathData = this.pathData.replace(/\/$/, '')
    this.pathScripts = path.join(config.root, config.scripts.path)

    this.pathStructure = path.join(config.root, config.structure.url)
    this.pathReference = path.join(config.root, config.reference.url)
    this.pathLocales = path.join(config.root, 'locales')

    this.connections = []

    this.activities = User.utils.getActivity()

    this._watcherActivity()

    this.updateStructureAndTemplates()

    cmsTemplates.template.autoCreatePostFromTemplates(
      this._structureAndTemplates.templates,
    )

    await this.getKeysFromSelect()
  }

  initDev() {
    console.log(`You are in ${process.env.NODE_ENV} mode`)
    console.log(
      'which means every change in your themes (templates, partials and assets), reference and structure folders will dynamically update your site',
    )
    console.log("In production, this mode shouldn't be used.")

    this._watchersStart()

    var lport = process.env.LIVERELOAD_PORT || 35729
    this.lserver = express()

    // Launching a Livereload server
    this.lserver
      .use(bodyParser.json())
      .use(bodyParser.urlencoded({extended: true}))
      .use(tinylr.middleware({app: this.lserver}))
      .listen(lport, function () {
        console.log('Livereload listening on %d', lport)
      })
      .on('error', function (err) {
        if (err.code == 'EADDRINUSE') {
          console.error(
            clc.red("can't start the Abe's watch server\n"),
            `This watch server has tried to listen on the port ${lport} but this server is already in use by another process...`,
          )
        } else {
          console.error(err)
        }
      })

    process.on('SIGINT', () => {
      try {
        this.lserver.close(() => {
          console.log('SIGINT:Livereload server has been gracefully terminated')
          process.exit(0)
        })
      } catch (error) {}
    })
    process.on('SIGTERM', () => {
      try {
        this.lserver.close(() => {
          console.log(
            'SIGTERM:Livereload server has been gracefully terminated',
          )
          process.exit(0)
        })
      } catch (error) {}
    })

    // sync assets from templates to /site
    cmsTemplates.assets.copy()
  }

  _watcherActivity() {
    this.events.activity = new events.EventEmitter(0)

    this.events.activity.on(
      'activity',
      function (data) {
        data.time = new Date().toISOString()
        if (data.user && data.user.username) {
          data.user = data.user.username
        } else {
          data.user = 'admin'
        }
        this.addActivity(data)
        this.events.activity.emit('activity-stream', data)
      }.bind(this),
    )
  }

  _watchDirectory(dirPath) {
    return chokidar.watch(dirPath, {ignoreInitial: true})
  }

  _watchersStart() {
    this.events.template = new events.EventEmitter(0)
    this.events.structure = new events.EventEmitter(0)
    this.events.reference = new events.EventEmitter(0)
    this.events.scripts = new events.EventEmitter(0)
    this.events.locales = new events.EventEmitter(0)

    const templateExtension = `.${config.files.templates.extension}`

    const handleTemplateFile = (f) => {
      if (f.indexOf(templateExtension) < 0) {
        cmsTemplates.assets.copy()
        if (typeof this.lserver != 'undefined') {
          tinylr.changed(f)
        }
        console.log('Assets have been synchronized: ' + f)
      } else {
        this.getKeysFromSelect()
        this.changed('structure')
        if (typeof this.lserver != 'undefined') {
          tinylr.changed(f)
        }
        this.events.template.emit('update')
      }
    }

    // watch template folder
    try {
      fs.accessSync(this.pathTemplates, fs.F_OK)
      this._watchTemplateFolder = this._watchDirectory(this.pathTemplates)
      this._watchTemplateFolder
        .on('add', handleTemplateFile)
        .on('change', handleTemplateFile)
        .on('unlink', handleTemplateFile)
    } catch (e) {
      console.log('the directory ' + this.pathTemplates + ' does not exist')
    }

    const handlePartialFile = (f) => {
      this.getKeysFromSelect()
      this.changed('structure')
      if (typeof this.lserver != 'undefined') {
        tinylr.changed(f)
      }
      this.events.template.emit('update')
    }

    // watch partial folder
    try {
      fs.accessSync(this.pathPartials, fs.F_OK)
      this._watchPartialsFolder = this._watchDirectory(this.pathPartials)
      this._watchPartialsFolder
        .on('add', handlePartialFile)
        .on('change', handlePartialFile)
        .on('unlink', handlePartialFile)
    } catch (e) {
      console.log('the directory ' + this.pathPartials + ' does not exist')
    }

    const handleStructureChange = () => {
      this.changed('structure')
      this.events.structure.emit('update')
    }

    // watch structure folder
    try {
      fs.accessSync(this.pathStructure, fs.F_OK)
      this._watchStructure = this._watchDirectory(this.pathStructure)
      this._watchStructure
        .on('add', handleStructureChange)
        .on('change', handleStructureChange)
        .on('unlink', handleStructureChange)
    } catch (e) {
      console.log('the directory ' + this.pathStructure + ' does not exist')
    }

    const handleReferenceFile = (f) => {
      this.updateReferences(f)
      if (typeof this.lserver != 'undefined') {
        tinylr.changed(f)
      }
      this.events.reference.emit('update')
    }

    const handleReferenceRemove = (f) => {
      this.updateReferences()
      if (typeof this.lserver != 'undefined') {
        tinylr.changed(f)
      }
      this.events.reference.emit('update')
    }

    // watch reference folder
    try {
      fs.accessSync(this.pathReference, fs.F_OK)
      this._watchReferenceFolder = this._watchDirectory(this.pathReference)
      this._watchReferenceFolder
        .on('add', handleReferenceFile)
        .on('change', handleReferenceFile)
        .on('unlink', handleReferenceRemove)
    } catch (e) {
      console.log('the directory ' + this.pathReference + ' does not exist')
    }

    const handleLocaleFile = (f) => {
      coreUtils.locales.instance.reloadLocales()
      if (typeof this.lserver != 'undefined') {
        tinylr.changed(f)
      }
      this.events.locales.emit('update')
    }

    // watch locales folder
    try {
      fs.accessSync(this.pathLocales, fs.F_OK)
      this._watchLocalesFolder = this._watchDirectory(this.pathLocales)
      this._watchLocalesFolder
        .on('add', handleLocaleFile)
        .on('change', handleLocaleFile)
        .on('unlink', handleLocaleFile)
    } catch (e) {
      console.log('the directory ' + this.pathLocales + ' does not exist')
    }

    const handleScriptsChange = () => {
      abeExtend.plugins.instance.updateScripts()
      this.events.scripts.emit('update')
    }

    // watch scripts folder
    try {
      fs.accessSync(this.pathScripts, fs.F_OK)
      this._watchScripts = this._watchDirectory(this.pathScripts)
      this._watchScripts
        .on('add', handleScriptsChange)
        .on('change', handleScriptsChange)
        .on('unlink', handleScriptsChange)
    } catch (e) {
      console.log('the directory ' + this.pathScripts + ' does not exist')
    }
  }

  getKeysFromSelect() {
    this._whereKeys = []
    var p = new Promise((resolve) => {
      cmsTemplates.template
        .getTemplatesAndPartials(this.pathTemplates, this.pathPartials)
        .then(
          (templatesList) => {
            return cmsTemplates.template
              .getTemplatesTexts(templatesList)
              .then(
                (templatesText) => {
                  return cmsTemplates.template
                    .getAbeRequestWhereKeysFromTemplates(templatesText)
                    .then(
                      async (whereKeys) => {
                        this._whereKeys = whereKeys
                        this._slugs =
                          cmsTemplates.template.getAbeSlugFromTemplates(
                            templatesText,
                          )
                        this._precontribution =
                          cmsTemplates.template.getAbePrecontribFromTemplates(
                            templatesText,
                          )
                        await this.updateList()
                        resolve()
                      },
                      (e) => {
                        console.log(
                          'Reject: Manager.findRequestColumns',
                          e.stack,
                        )
                      },
                    )
                    .catch((e) => {
                      console.log('Error: Manager.findRequestColumns', e.stack)
                    })
                },
                (e) => {
                  console.log('Reject: Manager.getTemplatesTexts', e.stack)
                },
              )
              .catch((e) => {
                console.log('Error: Manager.getTemplatesTexts', e.stack)
              })
          },
          (e) => {
            console.log('Manager.getKeysFromSelect', e.stack)
          },
        )
        .catch((e) => {
          console.log('Manager.getKeysFromSelect', e.stack)
        })
    })

    return p
  }

  getStructureAndTemplates() {
    return this._structureAndTemplates
  }

  updateStructureAndTemplates() {
    this._structureAndTemplates =
      cmsTemplates.template.getStructureAndTemplates()
  }

  getThumbsList() {
    if (typeof this._thumbs === 'undefined' || this._thumbs === null)
      this._thumbs = cmsMedia.image.getThumbsList()
    return this._thumbs
  }

  addThumbsToList(thumb) {
    this.changed('thumbs')
  }

  getReferences() {
    if (typeof this._references === 'undefined' || this._references === null)
      this.updateReferences()
    return this._references
  }

  getPrecontribution() {
    return this._precontribution
  }

  getSlugs() {
    return this._slugs
  }

  updateReferences(referenceName) {
    var references = cmsReference.reference.getFiles()
    if (referenceName && this._references && references[referenceName])
      this._references[referenceName] = references[referenceName]
    else this._references = references

    return this
  }

  getList() {
    return this._list
  }

  /**
   * Rebuild the caches another instance (or process) has changed since the
   * last call. The server runs it before each request.
   */
  sync() {
    if (this._versions == null) return Promise.resolve()
    if (this._syncing == null) {
      this._syncing = this._sync().finally(() => {
        this._syncing = null
      })
    }
    return this._syncing
  }

  async _sync() {
    for (const name of CACHES) {
      const version = coreUtils.shared.version(name)
      if (version !== this._versions[name]) {
        this._versions[name] = version
        this._invalidate(name)
      }
    }
    if (this._listStale) {
      this._listStale = false
      await this.updateList()
    }
  }

  _invalidate(name) {
    if (name === 'posts') this._listStale = true
    else if (name === 'structure') this.updateStructureAndTemplates()
    else if (name === 'references') this._references = null
    else if (name === 'thumbs') this._thumbs = null
  }

  /**
   * Record that what a cache is built from has changed, so that every
   * instance rebuilds it. For 'posts', call it once this instance's list
   * already holds the change.
   * @param {String} name one of CACHES
   */
  changed(name) {
    const version = coreUtils.shared.bump(name)
    // not initialized (command line, tests): nothing cached here
    if (this._versions == null) return
    // another instance changed it too since our last sync: rebuild ours
    const missed = version !== this._versions[name] + 1
    this._versions[name] = version
    if (name !== 'posts') this._invalidate(name)
    else if (missed) this._listStale = true
  }

  getListWithStatusOnFolder(status, subPath = '') {
    let list = []
    const subPathFull = `${subPath.replace(/^\/|\/$/g, '')}/`

    Array.prototype.forEach.call(this._list, (file) => {
      if (
        typeof file[status] !== 'undefined' &&
        file[status] !== null &&
        (subPath === '' || file.path.startsWith(subPathFull))
      ) {
        list.push(file)
      }
    })

    return list
  }

  setList(list) {
    this._list = list

    return this
  }

  /**
   * return true if postUrl is found in the Manager list
   * @param {String} postUrl The url path of the file
   */
  postExist(postUrl) {
    const docPath = cmsData.utils.getDocRelativePathFromPostUrl(postUrl)
    const found = coreUtils.array.find(this._list, 'path', docPath)

    if (found.length > 0) {
      return true
    }
    return false
  }

  /**
   * When a post is modified or created, this method is called so that the manager updates the list with the updated/new item
   * @param {String} revisionPath The full path to the post
   */
  async updatePostInList(revisionPath) {
    if (typeof this._list === 'undefined' || this._list === null) {
      await this.updateList()
    }
    const docPath = cmsData.utils.getDocRelativePath(revisionPath)
    const found = coreUtils.array.find(this._list, 'path', docPath)
    const json = await cmsData.revision.getDoc(revisionPath)
    let index
    let merged = {}
    let revision = cmsData.revision.getFileObject(revisionPath, json)
    revision = cmsData.file.getAbeMeta(revision, json)
    Array.prototype.forEach.call(this._whereKeys, (key) => {
      var keyFirst = key.split('.')[0]
      revision[keyFirst] = json[keyFirst]
    })

    if (found.length > 0) {
      index = found[0]
      merged[docPath] = this._list[index]
      // If I publish, I remove the previous published versions
      if (revision.abe_meta.status === 'publish') {
        Array.prototype.forEach.call(
          merged[docPath].revisions,
          (revision, revIndex) => {
            if (revision.abe_meta.status === 'publish') {
              merged[docPath].revisions.splice(revIndex, 1)
            }
          },
        )
      }
      merged[docPath].revisions.push(JSON.parse(JSON.stringify(revision)))
      const sortedResult = cmsData.revision.sortRevisions(merged)
      // Does the publish version has been removed (in the case of unpublish) ?
      if (
        sortedResult[0]['publish'] &&
        !(await cmsData.revision.exist(sortedResult[0]['publish']['path']))
      ) {
        delete sortedResult[0]['publish']
      }
      this._list[index] = sortedResult[0]
    } else {
      index = this._list.length
      let rev = []
      rev.push(revision)
      merged = cmsData.revision.mergeRevisions(rev)
      const sortedResult = cmsData.revision.sortRevisions(merged)
      this._list.push(sortedResult[0])
    }

    this._list.sort(coreUtils.sort.predicatBy('date', -1))
    this.historize(index)
    this.changed('posts')
  }

  /**
   * When data.history is set, we do keep the number of revisions = history in the most recent date order
   * @param  {[type]} index [description]
   * @return {[type]}       [description]
   */
  historize(index) {
    if (config.data.history && config.data.history > 0) {
      let arStatus = []
      if (this._list[index].revisions.length > config.data.history) {
        Array.prototype.forEach.call(
          this._list[index].revisions,
          (revision, revIndex) => {
            if (revIndex >= config.data.history) {
              if (revision.abe_meta.status === 'publish') {
                if (arStatus.indexOf(revision.abe_meta.status) < 0) {
                  arStatus.push(revision.abe_meta.status)
                } else {
                  this._list[index].revisions.splice(revIndex, 1)
                }
              } else {
                this._list[index].revisions.splice(revIndex, 1)
                cmsOperations.remove.removeRevision(revision.path)
              }
            } else if (arStatus.indexOf(revision.abe_meta.status) < 0) {
              arStatus.push(revision.abe_meta.status)
            }
          },
        )
      }
    }
  }

  /**
   * When a post is deleted, this method is called so that the manager updates the list with the removed item
   * @param {String} postUrl The URL of the post
   */
  removePostFromList(postUrl) {
    const docPath = cmsData.utils.getDocRelativePathFromPostUrl(postUrl)
    this._list = coreUtils.array.removeByAttr(this._list, 'path', docPath)
    this.changed('posts')
  }

  /**
   * This method loads all posts into an array with values used in "select" statements from templates
   * + abe_meta data
   * @return {Array} Array of objects representing the posts including their revisions
   */
  async updateList() {
    // a change made while the list loads bumps the version again
    const version = coreUtils.shared.version('posts')
    this._listStale = false
    this._list = await cmsData.revision.getAllWithKeys(this._whereKeys)
    this._list.sort(coreUtils.sort.predicatBy('date', -1))
    if (this._versions != null) this._versions.posts = version
    console.log('Manager updated')
  }

  getPage(
    start = 0,
    length = 20,
    sortField = 'date',
    sortDir = -1,
    search = '',
    searchFields = ['abe_meta.link', 'abe_meta.template', 'name'],
  ) {
    if (!this._list) {
      return {
        recordsTotal: 0,
        recordsFiltered: 0,
        data: [],
      }
    }

    const total = this._list.length
    let totalFiltered = total
    let list = this._list.slice()

    if (search !== '') {
      const searches = search.split(' ')
      for (var i = 0; i < searches.length; i++) {
        list = coreUtils.array.facet(list, searchFields, searches[i])
      }

      totalFiltered = list.length
    }

    if (sortField != 'date' || sortDir != -1) {
      list.sort(coreUtils.sort.predicatBy(sortField, sortDir))
    }

    list = list.slice(start, start + length)

    return {
      recordsTotal: total,
      recordsFiltered: totalFiltered,
      data: list,
    }
  }

  /**
   * Take the lock of a process for this site, shared by every instance.
   * @return {Boolean} false when the process already runs somewhere
   */
  addProcess(name) {
    return coreUtils.shared.lock(`process:${name}`, PROCESS_LOCK_TTL)
  }

  removeProcess(name) {
    coreUtils.shared.unlock(`process:${name}`)
  }

  isProcessRunning(name) {
    return coreUtils.shared.isLocked(`process:${name}`)
  }

  getActivities() {
    return User.utils.getActivity()
  }

  addActivity(activity) {
    User.utils.addActivity(activity)
  }

  getConnections() {
    return this.connections
  }

  addConnection(res) {
    this.connections.push(res)
  }

  removeConnection(res) {
    var i = this.connections.indexOf(res)
    if (i !== -1) {
      this.connections.splice(i, 1)
    }
  }
}

export default Manager

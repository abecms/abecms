import {config, cmsData, abeExtend, Manager} from '../../../cli/index.js'

/**
 * This route returns the editor page as HTML
 * @param  {[type]}   req  [description]
 * @param  {[type]}   res  [description]
 * @param  {Function} next [description]
 * @return {[type]}        [description]
 */
var route = async function (req, res, next) {
  abeExtend.hooks.instance.trigger('beforeRoute', req, res, next)
  if (typeof res._header !== 'undefined' && res._header !== null) return

  var filePath = req.path.replace(/^\/abe\/rest\/post\/?/i, '')
  if (filePath === '' || filePath === '/') {
    return res.status(404).json({success: 0, message: 'Not found'})
  }

  // this route is public: anonymous callers only get the published version,
  // logged-in back office users also get the drafts (latest revision)
  var canSeeDrafts = config.users.enable && res.user != null
  var revision = null
  if (canSeeDrafts) {
    revision = cmsData.revision.getDocumentRevision(filePath)
  } else {
    var jsonPath = filePath.replace(
      '.' + config.files.templates.extension,
      '.json',
    )
    var entry = (Manager.instance.getList() || []).find(
      (file) =>
        file.path != null && file.path.endsWith(jsonPath) && file.publish,
    )
    revision = entry ? entry.publish : null
  }

  if (revision == null || revision.path == null) {
    return res.status(404).json({success: 0, message: 'Not found'})
  }
  var json = await cmsData.revision.getDoc(revision.path)
  res.json(json)
}

export default route

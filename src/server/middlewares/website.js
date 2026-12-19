import path from 'path'
import fs from 'fs'

import {coreUtils, config, abeExtend, Manager} from '../../cli/index.js'

var middleware = function (req, res, next) {
  if (req.path.toLowerCase().startsWith('/abe')) {
    return next()
  }

  if (req.path === '/' || req.path.indexOf('.') === -1) {
    res.redirect('/abe')
  } else if (
    path.extname(req.path) ===
    '.' + config.files.templates.extension
  ) {
    var html = ''

    // only files of the published site, never outside of it
    var page = coreUtils.safePath.resolveInside(
      Manager.instance.pathPublish,
      req.path,
      {decode: true},
    )
    if (page != null && coreUtils.file.exist(page)) {
      html = fs.readFileSync(page, 'utf8')
    } else {
      return next()
    }

    html = abeExtend.hooks.instance.trigger(
      'beforePreview',
      html,
      req,
      res,
      next,
    )
    res.set('Content-Type', 'text/html')
    return res.send(html)
  } else {
    return next()
  }
}

export default middleware

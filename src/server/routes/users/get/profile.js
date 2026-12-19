import pkg from '../../../../../package'
import fs from 'fs-extra'
import path from 'path'

import {coreUtils, config, Handlebars} from '../../../../cli'
import {PROFILE_FIELDS} from '../post/profile'

var route = function route(req, res) {
  // without user management there is no profile to show
  if (res.user == null) {
    return res.redirect('/abe/editor')
  }

  var resHtml = ''

  var page = path.join(__dirname + '/../../../views/users/profile.html')
  if (coreUtils.file.exist(page)) {
    resHtml = fs.readFileSync(page, 'utf8')
  }

  var template = Handlebars.compile(resHtml)

  var userEditable = {}
  PROFILE_FIELDS.forEach((field) => {
    userEditable[field] = res.user[field] != null ? res.user[field] : ''
  })

  var tmp = template({
    csrfToken: res.locals.csrfToken,
    config: config,
    userEditable: userEditable,
    express: {
      req: req,
      res: res,
    },
    info: req.flash('info'),
    error: req.flash('error'),
    isProfile: true,
    user: res.user,
    manager: {
      config: JSON.stringify(config),
    },
    abeVersion: pkg.version,
  })

  return res.send(tmp)
}

export default route

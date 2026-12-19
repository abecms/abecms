import fs from 'fs-extra'
import path from 'path'

import {coreUtils, config, Handlebars} from '../../../../cli/index.js'

var route = function route(req, res) {
  var resHtml = ''

  var page = path.join(import.meta.dirname + '/../../../views/users/login.html')
  if (coreUtils.file.exist(page)) {
    resHtml = fs.readFileSync(page, 'utf8')
  }

  var template = Handlebars.compile(resHtml)

  var tmp = template({
    csrfToken: res.locals.csrfToken,
    config: JSON.stringify(config),
    express: {
      req: req,
      res: res,
    },
    info: req.flash('info'),
  })

  return res.send(tmp)
}

export default route

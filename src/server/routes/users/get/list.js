import pkg from '../../../../../package.json' with {type: 'json'}
import fs from 'fs-extra'
import path from 'path'

import {coreUtils, config, Handlebars, User} from '../../../../cli/index.js'

var route = function route(req, res) {
  var resHtml = ''

  var page = path.join(
    import.meta.dirname + '/../../../views/users/users-list.html',
  )
  if (coreUtils.file.exist(page)) {
    resHtml = fs.readFileSync(page, 'utf8')
  }

  var template = Handlebars.compile(resHtml)

  var roles = config.users.roles
  var tmp = template({
    users: User.utils.getAll(),
    user: res.user,
    config: config,
    roles: roles,
    isMembers: true,
    manager: {
      config: JSON.stringify(config),
    },
    abeVersion: pkg.version,
  })

  return res.send(tmp)
}

export default route

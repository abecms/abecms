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
  var allowed = (route) =>
    User.utils.isUserAllowedOnRoute(res.user?.role?.workflow, route)
  var tmp = template({
    members: {
      users: User.utils.getAll().map(User.utils.publicUser),
      roles: roles.map((role) => role.name),
      currentUserId: res.user?.id ?? null,
      can: {
        add: allowed('/abe/users/add'),
        update: allowed('/abe/users/update'),
        remove: allowed('/abe/users/remove'),
        activate: allowed('/abe/users/activate'),
      },
    },
    user: res.user,
    // the layout prints it for the scripts that post
    csrfToken: res.locals.csrfToken,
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

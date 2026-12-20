import {config} from '../../cli/index.js'

// The roles page (/abe/list-url): the routes each role may use, saved in the
// site's abe.json. The admin role may use them all and is never saved.
var route = function (req, res) {
  var authorizations = req.body

  let json = config.getLocalConfig()
  // a site's abe.json need not have any user setting yet
  json.users = json.users || {}
  json.users.routes = json.users.routes || {}

  Array.prototype.forEach.call(Object.keys(authorizations), (key) => {
    if (key != 'admin') {
      json.users.routes[key] = authorizations[key]
    }
  })

  // the roles the site does not set keep their default routes
  config.users.routes = Object.assign(
    {},
    config.users.routes,
    json.users.routes,
  )
  config.save(json)

  res.set('Content-Type', 'application/json')
  res.send(
    JSON.stringify({
      success: 1,
      message: 'config saved',
    }),
  )
}

export default route

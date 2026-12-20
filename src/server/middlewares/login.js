import {User} from '../../cli/index.js'

var middleware = function (req, res, next) {
  if (req.url.indexOf('/abe/') > -1 && req.url.indexOf('/abe/rest/') < 0) {
    var send = res.send
    res.send = function (string) {
      if (typeof string === 'string' || string instanceof Buffer) {
        var body = string instanceof Buffer ? string.toString() : string
        // the login pages may not load it before logging in
        if (!User.utils.isPublicAbeRoute(req.path))
          body = body.replace(/<\/body>/g, function (w) {
            return (
              "<script nonce='" +
              res.locals.cspNonce +
              "' src='/abecms/scripts/user-login-compiled.js'></script>" +
              w
            )
          })
        body = body.replace(/<\/form>/g, function (w) {
          return (
            "<input type='hidden' name='_csrf' value='" +
            res.locals._csrf +
            "' />" +
            w
          )
        })
        send.call(this, body)
      } else {
        send.call(this, string)
      }
    }
    // res.locals.csrfToken = token
    next()
  } else {
    next()
  }
}

export default middleware

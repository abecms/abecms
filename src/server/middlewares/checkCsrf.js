import {invalidCsrfTokenError} from './csrf.js'
import {User} from '../../cli/index.js'

/**
 * A request may skip the CSRF check only when it cannot ride on a browser
 * session: the public login routes (no session yet), and API clients that
 * authenticate with an Authorization header instead of the session cookie.
 */
function mayBypassCsrf(req) {
  if (User.utils.isPublicAbeRoute(req.path)) return true
  return /^Bearer\s+\S+/.test(req.get('authorization') || '')
}

var middleware = function (err, req, res, next) {
  if (err !== invalidCsrfTokenError && err.code !== 'EBADCSRFTOKEN') {
    return next(err)
  }
  if (mayBypassCsrf(req)) return next()

  if (/text\/html/.test(req.get('accept') || '')) {
    res.redirect('/abe/users/login')
  } else {
    res.status(403).json({success: 0, message: 'form tampered with !'})
  }
}

export default middleware

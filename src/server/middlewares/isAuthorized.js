import {config, User} from '../../cli'

function deny(req, res) {
  if (/text\/html/.test(req.get('accept') || '')) {
    res.redirect('/abe/users/login')
  } else {
    res.status(401).json({success: 0, message: 'Not authorized !'})
  }
}

var middleware = function (req, res, next) {
  res.user = null
  if (!config.users.enable) {
    if (User.utils.normalizeRoute(req.path) === '/abe/users/login') {
      res.redirect('/abe/editor')
      return
    }
    next()
    return
  }

  var decoded = User.utils.decodeUser(req, res)
  var user = decoded.iss != null ? User.utils.findSync(decoded.iss) : null
  // a deactivated or deleted user loses access at once, token or not
  if (user != null && user.actif !== 1) user = null
  res.user = user

  if (!User.utils.isAbeRestrictedUrl(req.path)) {
    if (
      user != null &&
      User.utils.normalizeRoute(req.path) === '/abe/users/login' &&
      req.method === 'GET'
    ) {
      res.redirect('/abe')
      return
    }
    next()
    return
  }

  if (
    user != null &&
    User.utils.isUserAllowedOnRoute(user.role.workflow, req.path)
  ) {
    next()
  } else {
    deny(req, res)
  }
}

export default middleware

import {config, User} from '../../cli/index.js'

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

  // a revoked token, or a deactivated or deleted user, loses access at once
  var user = User.utils.userFromToken(User.utils.decodeUser(req, res))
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

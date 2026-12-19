import {User} from '../../../../cli/index.js'

var route = function route(req, res) {
  User.utils.revokeRequestToken(req, res)
  User.utils.clearTokenCookie(req, res)

  req.logout(function () {
    res.redirect('/abe/users/login')
  })
}

export default route

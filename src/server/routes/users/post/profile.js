import {User} from '../../../../cli/index.js'

// The only fields a user may change on their own profile.
export const PROFILE_FIELDS = ['name', 'email']

var route = function (req, res) {
  var user = res.user
  if (user == null) return res.redirect('/abe/users/login')
  var body = req.body

  if (
    body.oldpassword != null &&
    body.oldpassword != '' &&
    body.password != null &&
    body.password != '' &&
    body['repeat-password'] != null &&
    body['repeat-password'] != ''
  ) {
    if (body.password !== body['repeat-password']) {
      req.flash('error', 'password must be the same')
      return res.redirect('/abe/users/profile')
    }

    if (!User.utils.isValid(user, body.oldpassword)) {
      req.flash('error', 'Wrong password')
      return res.redirect('/abe/users/profile')
    } else {
      var toUpdate = {
        id: user.id,
        password: body.password,
        username: user.username,
      }
      var resultUpdatePassword = User.operations.updatePassword(
        toUpdate,
        toUpdate.password,
      )
      if (resultUpdatePassword.success === 0) {
        req.flash('error', resultUpdatePassword.message)
        return res.redirect('/abe/users/profile')
      }
      // the password change logs out every other session; this one gets a
      // fresh token
      User.utils.setTokenCookie(
        req,
        res,
        User.utils.createToken(User.utils.findSync(user.id)),
      )
    }
  }

  var changes = {id: user.id}
  PROFILE_FIELDS.forEach((field) => {
    if (typeof body[field] === 'string') changes[field] = body[field]
  })

  var result = User.operations.update(changes)
  if (result.success === 0) {
    req.flash('error', result.message)
    return res.redirect('/abe/users/profile')
  }
  req.flash('info', 'Profile updated')
  return res.redirect('/abe/users/profile')
}

export default route

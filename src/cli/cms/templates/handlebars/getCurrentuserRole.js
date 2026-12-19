import {User} from '../../../index.js'

export default function getCurrentuserRole(obj) {
  if (typeof obj.express !== 'undefined' && obj.express !== null) {
    var token = User.utils.getTokenFromCookies(obj.express.req, obj.express.res)
    if (typeof token !== 'undefined' && token !== null && token !== '') {
      var user = User.utils.userFromToken(User.utils.verifyToken(token))
      if (user && user.role) return user.role.workflow

      return null
    }
  }
  return ''
}

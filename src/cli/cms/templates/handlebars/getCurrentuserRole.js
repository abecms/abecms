import {User} from '../../../'

export default function getCurrentuserRole(obj) {
  if (typeof obj.express !== 'undefined' && obj.express !== null) {
    var token = User.utils.getTokenFromCookies(obj.express.req, obj.express.res)
    if (typeof token !== 'undefined' && token !== null && token !== '') {
      var decoded = User.utils.verifyToken(token)
      if (decoded == null) return null
      var user = User.utils.findSync(decoded.iss)
      if (user && user.role) return user.role.workflow

      return null
    }
  }
  return ''
}

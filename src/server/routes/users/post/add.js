import {User} from '../../../../cli/index.js'

var route = function (req, res) {
  var result = User.operations.add(req.body)
  if (result.success === 1) result.user = User.utils.publicUser(result.user)
  return res.status(200).json(result)
}

export default route

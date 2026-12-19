import {User} from '../../../../cli/index.js'

var route = function (req, res) {
  User.operations.deactivate(req.body.id)
  return res.status(200).json({sucess: 1})
}

export default route

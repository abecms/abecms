import {User} from '../../../../cli/index.js'

var route = function (req, res) {
  User.operations.activate(req.body.id)
  return res.status(200).json({success: 1})
}

export default route

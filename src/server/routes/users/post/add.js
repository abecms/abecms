import {User} from '../../../../cli/index.js'

var route = function (req, res) {
  return res.status(200).json(User.operations.add(req.body))
}

export default route

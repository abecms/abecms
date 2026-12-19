import {config, abeExtend, User} from '../../cli/index.js'

// Sections of abe.json the back office config form shows and may change.
const EDITABLE = [
  'intlData',
  'templates',
  'structure',
  'data',
  'publish',
  'files',
  'upload',
]

/**
 * Saves the editable sections of the site config (abe.json).
 * POST only (CSRF-protected), and reserved to the roles of
 * config.users.manage when user management is on.
 */
var route = function (req, res, next) {
  abeExtend.hooks.instance.trigger('beforeRoute', req, res, next)
  if (typeof res._header !== 'undefined' && res._header !== null) return

  if (config.users.enable && !User.utils.canManageUsers(res.user)) {
    return res.status(403).json({success: 0, message: 'Not authorized !'})
  }

  var json = req.body && req.body.json
  if (json == null || typeof json !== 'object' || Array.isArray(json)) {
    return res.status(400).json({success: 0, message: 'invalid config'})
  }
  var changes = {}
  Object.keys(json).forEach((key) => {
    if (EDITABLE.includes(key)) changes[key] = json[key]
  })

  config.extend(changes)
  res.json({success: 1, json: changes})
}

export default route

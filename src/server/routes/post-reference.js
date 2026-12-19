import path from 'path'
import {
  config,
  abeExtend,
  cmsReference,
  coreUtils,
  Manager,
} from '../../cli/index.js'

var route = function (req, res) {
  if (typeof res._header !== 'undefined' && res._header !== null) return

  // a reference is one JSON file directly in the reference folder
  var name = req.body.url
  if (!coreUtils.safePath.isSafeName(name) || path.extname(name) !== '.json') {
    return res.status(400).json({success: 0, message: 'invalid reference name'})
  }
  var json
  try {
    json = JSON.parse(req.body.json)
  } catch {
    return res.status(400).json({success: 0, message: 'invalid JSON'})
  }
  cmsReference.reference.saveFile(name, json)
  if (
    config.publish['auto-republish'] &&
    config.publish['auto-republish'].active
  ) {
    var nbPosts = Manager.instance.getList().length
    if (config.publish['auto-republish'].limit >= nbPosts) {
      var generateArgs = []
      generateArgs.push(
        `ABE_DESTINATION=${path.relative(
          config.root,
          Manager.instance.pathPublish,
        )}`,
      )

      var proc = abeExtend.process('generate-posts', generateArgs, (data) => {
        res.app.emit('generate-posts', data)
      })
      if (proc) {
        res.app.emit('generate-posts', {percent: 0, time: '00:00sec'})
        console.log('generate-posts emitted')
      }
    }
  }
  res.set('Content-Type', 'application/json')
  res.send(JSON.stringify({success: 1}))
}

export default route

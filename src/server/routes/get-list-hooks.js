import pkg from '../../../package.json' with {type: 'json'}
import hooksDefault from '../../hooks/hooks.js'
import {abeExtend, config} from '../../cli/index.js'

// The hooks a plugin can use, with their parameters and what they return
var route = function (req, res, next) {
  abeExtend.hooks.instance.trigger('beforeRoute', req, res, next)

  var allHooks = []

  Array.prototype.forEach.call(Object.keys(hooksDefault), (hook) => {
    var hookString = hooksDefault[hook] + ''
    var match = /\((.*?)\)/.exec(hookString)
    var matchReturn = /return ([a-z1-Z-1-9]+)/.exec(hookString)
    allHooks.push({
      name: hook,
      params: match ? match[1] : 'null',
      back: matchReturn ? matchReturn[1].replace(';', '') : 'null',
    })
  })

  res.render('../views/list-hooks.html', {
    user: res.user,
    config,
    manager: {config: JSON.stringify(config)},
    hooks: allHooks,
    abeVersion: pkg.version,
  })
}

export default route

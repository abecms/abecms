import path from 'path'
import fs from 'fs'
import Handlebars from 'handlebars'
import hooksDefault from '../../hooks/hooks.js'
import {abeExtend, coreUtils} from '../../cli/index.js'

/**
 * This route returns the hooks list as html
 * @param  {[type]}   req  [description]
 * @param  {[type]}   res  [description]
 * @param  {Function} next [description]
 * @return {[type]}        [description]
 */
var route = function (req, res, next) {
  var html = ''

  abeExtend.hooks.instance.trigger('beforeRoute', req, res, next)

  var page = path.join(import.meta.dirname + '/../views/list-hooks.html')
  if (coreUtils.file.exist(page)) {
    html = fs.readFileSync(page, 'utf8')
  }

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

  var template = Handlebars.compile(html)
  var tmp = template({
    hooks: allHooks,
  })

  return res.send(tmp)
}

export default route

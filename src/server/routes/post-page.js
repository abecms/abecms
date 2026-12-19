import {abeExtend} from '../../cli/index.js'

import pageHelper from '../helpers/page.js'

var route = function (req, res, next) {
  abeExtend.hooks.instance.trigger('beforeRoute', req, res, next)
  if (typeof res._header !== 'undefined' && res._header !== null) return

  pageHelper(req, res, next, true)
}

export default route

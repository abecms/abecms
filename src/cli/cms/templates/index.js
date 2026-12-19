import Handlebars from 'handlebars'
import handlebarsHelperSlugify from 'handlebars-helper-slugify'
import {marked} from 'marked'
import {registerIntlHelpers} from './intl-helpers.js'

/* Handlebar utilities */
import attrAbe from './handlebars/attrAbe.js'
import className from './handlebars/className.js'
import cleanTab from './handlebars/cleanTab.js'
import ifCond from './handlebars/ifCond.js'
import ifIn from './handlebars/ifIn.js'
import isTrue from './handlebars/isTrue.js'
import eachGroup from './handlebars/eachGroup.js'
import math from './handlebars/math.js'
import moduloIf from './handlebars/moduloIf.js'
import notEmpty from './handlebars/notEmpty.js'
import printJson from './handlebars/printJson.js'
import translate from './handlebars/translate.js'
import times from './handlebars/times.js'
import lowercase from './handlebars/lowercase.js'
import uppercase from './handlebars/uppercase.js'
import setVariable from './handlebars/setVariable.js'
import isAuthorized from './handlebars/isAuthorized.js'
import concat from './handlebars/concat.js'
import getCurrentuserRole from './handlebars/getCurrentuserRole.js'

import * as templateModule from './template.js'
import * as assetsModule from './assets.js'
import * as astPrepareModule from './astPrepare.js'
import encodeAbeTagAsComment from './encodeAbeTagAsComment.js'
import insertDebugtoolUtilities from './insertDebugtoolUtilities.js'
import {createRequire} from 'module'

// plain objects, not frozen module namespaces: plugins and tests can
// replace one of their functions
const template = {...templateModule}
const assets = {...assetsModule}
const astPrepare = {...astPrepareModule}
const require = createRequire(import.meta.url)

/* Register utilities */
require('handlebars-helpers')({
  handlebars: Handlebars,
})
Handlebars.registerHelper('markdown', function (text) {
  return new Handlebars.SafeString(marked.parse(text || ''))
})
Handlebars.registerHelper('attrAbe', attrAbe)
Handlebars.registerHelper('className', className)
Handlebars.registerHelper('cleanTab', cleanTab)
Handlebars.registerHelper(
  'slugify',
  handlebarsHelperSlugify({Handlebars: Handlebars}).slugify,
)
Handlebars.registerHelper('ifCond', ifCond)
Handlebars.registerHelper('ifIn', ifIn)
Handlebars.registerHelper('isTrue', isTrue)
Handlebars.registerHelper('eachGroup', eachGroup)
Handlebars.registerHelper('math', math)
Handlebars.registerHelper('moduloIf', moduloIf)
Handlebars.registerHelper('notEmpty', notEmpty)
Handlebars.registerHelper('printJson', printJson)
Handlebars.registerHelper('i18nAbe', translate)
Handlebars.registerHelper('times', times)
Handlebars.registerHelper('lowercase', lowercase)
Handlebars.registerHelper('uppercase', uppercase)
Handlebars.registerHelper('setVariable', setVariable)
Handlebars.registerHelper('isAuthorized', isAuthorized)
Handlebars.registerHelper('concat', concat)
Handlebars.registerHelper('getCurrentuserRole', getCurrentuserRole)

registerIntlHelpers(Handlebars)

export {
  Handlebars,
  template,
  assets,
  astPrepare,
  encodeAbeTagAsComment,
  insertDebugtoolUtilities,
  attrAbe,
  className,
  cleanTab,
  ifCond,
  ifIn,
  isTrue,
  eachGroup,
  lowercase,
  uppercase,
  setVariable,
  isAuthorized,
  concat,
  getCurrentuserRole,
  math,
  moduloIf,
  notEmpty,
  printJson,
  translate,
  times,
}

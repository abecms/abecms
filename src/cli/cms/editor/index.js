import Handlebars from 'handlebars'
import {registerIntlHelpers} from '../templates/intl-helpers.js'
import form from './form.js'
import * as editorModule from './editor.js'
import * as schemaModule from './schema.js'

/* Handlebar abe */
import abeEngine from './handlebars/abeEngine.js'
import abeImport from './handlebars/abeImport.js'
import compileAbe from './handlebars/compileAbe.js'
import listPage from './handlebars/listPage.js'
import printConfig from './handlebars/printConfig.js'
import recursivePrintConfig from './handlebars/recursivePrintConfig.js'
import raw from './handlebars/raw.js'

// plain objects, not frozen module namespaces: plugins and tests can
// replace one of their functions
const editor = {...editorModule}
const schema = {...schemaModule}

Handlebars.registerHelper('abeImport', abeImport)
Handlebars.registerHelper('abe', compileAbe)
Handlebars.registerHelper('listPage', listPage)
Handlebars.registerHelper('printConfig', printConfig)
Handlebars.registerHelper('raw', raw)

registerIntlHelpers(Handlebars)

export {
  editor,
  schema,
  form,
  abeEngine,
  abeImport,
  compileAbe,
  listPage,
  printConfig,
  recursivePrintConfig,
  raw,
}

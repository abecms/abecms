import Handlebars from 'handlebars'
import {registerIntlHelpers} from '../templates/intl-helpers.js'
import form from './form.js'
import * as editorModule from './editor.js'
import * as schemaModule from './schema.js'

/* Handlebar abe */
import abeEngine from './handlebars/abeEngine.js'
import abeImport from './handlebars/abeImport.js'
import compileAbe from './handlebars/compileAbe.js'
import folders from './handlebars/folders.js'
import listPage from './handlebars/listPage.js'
import printBlock from './handlebars/printBlock.js'
import printConfig from './handlebars/printConfig.js'
import recursiveFolder from './handlebars/recursiveFolder.js'
import recursivePrintConfig from './handlebars/recursivePrintConfig.js'
import sourceAttr from './handlebars/sourceAttr.js'
import sourceAutocomplete from './handlebars/sourceAutocomplete.js'
import sourceOption from './handlebars/sourceOption.js'
import raw from './handlebars/raw.js'
import {
  printInput,
  getAttributes,
  getLabel,
  hint,
  createInputSource,
  createInputRich,
  createInputFile,
  createInputTextarea,
  createInputLink,
  createInputImage,
  createInputText,
} from './handlebars/printInput.js'

// plain objects, not frozen module namespaces: plugins and tests can
// replace one of their functions
const editor = {...editorModule}
const schema = {...schemaModule}

Handlebars.registerHelper('abeImport', abeImport)
Handlebars.registerHelper('abe', compileAbe)
Handlebars.registerHelper('folders', folders)
Handlebars.registerHelper('listPage', listPage)
Handlebars.registerHelper('printBlock', printBlock)
Handlebars.registerHelper('printConfig', printConfig)
Handlebars.registerHelper('printInput', printInput)
Handlebars.registerHelper('raw', raw)

registerIntlHelpers(Handlebars)

export {
  editor,
  schema,
  form,
  abeEngine,
  abeImport,
  compileAbe,
  folders,
  listPage,
  printBlock,
  printConfig,
  recursiveFolder,
  recursivePrintConfig,
  sourceAttr,
  sourceAutocomplete,
  sourceOption,
  raw,
  printInput,
  getAttributes,
  getLabel,
  hint,
  createInputSource,
  createInputRich,
  createInputFile,
  createInputTextarea,
  createInputLink,
  createInputImage,
  createInputText,
}

import attr from './attr.js'
import fileAttr from './fileAttr.js'
import * as attributesModule from './attributes.js'
import * as valuesModule from './values.js'
import * as regexModule from './regex.js'
import * as sqlModule from './sql.js'
import * as sourceModule from './source.js'
import * as revisionModule from './revision.js'
import * as metasModule from './metas.js'
import * as fileModule from './file.js'
import * as utilsModule from './utils.js'
import * as sortModule from './sort.js'

// plain objects, not frozen module namespaces: plugins and tests can
// replace one of their functions
const attributes = {...attributesModule}
const values = {...valuesModule}
const regex = {...regexModule}
const sql = {...sqlModule}
const source = {...sourceModule}
const revision = {...revisionModule}
const metas = {...metasModule}
const file = {...fileModule}
const utils = {...utilsModule}
const sort = {...sortModule}

export {
  values,
  attributes,
  attr,
  fileAttr,
  sql,
  source,
  revision,
  regex,
  metas,
  file,
  utils,
  sort,
}

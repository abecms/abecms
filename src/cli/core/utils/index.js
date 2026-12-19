// @ts-check
import * as arrayModule from './array.js'
import * as sortModule from './sort.js'
import * as textModule from './text.js'
import locales from './locales.js'
import * as slugModule from './slug.js'
import * as fileModule from './file.js'
import * as randomModule from './random.js'
import * as mailModule from './mail.js'
import * as objectPathModule from './objectPath.js'
import * as safePathModule from './safePath.js'
import * as unzipModule from './unzip.js'
import * as sharedModule from '../store/shared.js'

// plain objects, not frozen module namespaces: plugins and tests can
// replace one of their functions
const array = {...arrayModule}
const sort = {...sortModule}
const text = {...textModule}
const slug = {...slugModule}
const file = {...fileModule}
const random = {...randomModule}
const mail = {...mailModule}
const objectPath = {...objectPathModule}
const safePath = {...safePathModule}
const unzip = {...unzipModule}
const shared = {...sharedModule}

export {
  array,
  sort,
  text,
  locales,
  slug,
  file,
  random,
  mail,
  objectPath,
  safePath,
  unzip,
  shared,
}

import manager from './manager.js'
import * as operationsModule from './operations.js'
import * as utilsModule from './utils.js'

// plain objects, not frozen module namespaces: plugins and tests can
// replace one of their functions
const operations = {...operationsModule}
const utils = {...utilsModule}

export {manager, operations, utils}

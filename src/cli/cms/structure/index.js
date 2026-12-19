import * as structureModule from './structure.js'

// plain objects, not frozen module namespaces: plugins and tests can
// replace one of their functions
const structure = {...structureModule}

export {structure}

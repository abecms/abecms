import * as referenceModule from './reference.js'

// plain objects, not frozen module namespaces: plugins and tests can
// replace one of their functions
const reference = {...referenceModule}

export {reference}

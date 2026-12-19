import * as imageModule from './image.js'

// plain objects, not frozen module namespaces: plugins and tests can
// replace one of their functions
const image = {...imageModule}

export {image}

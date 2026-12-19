import * as themesModule from './themes.js'

// plain objects, not frozen module namespaces: plugins and tests can
// replace one of their functions
const themes = {...themesModule}

export {themes}

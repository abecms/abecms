import create from './create.js'
import duplicate from './duplicate.js'
import * as saveModule from './save.js'
import * as postModule from './post.js'
import * as removeModule from './remove.js'
import * as abifyModule from './abify.js'
import initSite from './initSite.js'

// plain objects, not frozen module namespaces: plugins and tests can
// replace one of their functions
const save = {...saveModule}
const post = {...postModule}
const remove = {...removeModule}
const abify = {...abifyModule}

export {create, duplicate, save, post, remove, abify, initSite}

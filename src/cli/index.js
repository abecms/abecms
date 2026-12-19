import Handlebars from 'handlebars'
import fs from 'fs'
import clc from 'cli-color'

import {
  translate,
  cleanTab,
  math,
  notEmpty,
  printJson,
  className,
  moduloIf,
  attrAbe,
  ifIn,
  ifCond,
  isAuthorized,
} from './cms/templates/index.js'

import {
  abeImport,
  printBlock,
  printInput,
  listPage,
  abeEngine,
  compileAbe,
  folders,
  printConfig,
} from './cms/editor/index.js'

import Manager from './core/manager/Manager.js'
import Page from './cms/Page.js'

import config from './core/config/config.js'
import * as mongo from './core/database/mongo.js'

import * as cmsData from './cms/data/index.js'
import * as cmsEditor from './cms/editor/index.js'
import * as cmsOperations from './cms/operations/index.js'
import * as cmsTemplates from './cms/templates/index.js'
import * as cmsReference from './cms/reference/index.js'
import * as cmsStructure from './cms/structure/index.js'
import * as cmsThemes from './cms/themes/index.js'
import * as cmsMedia from './cms/media/index.js'
import * as coreUtils from './core/utils/index.js'
import * as abeExtend from './extend/index.js'
import * as User from './users/index.js'

// Kept for plugins that used the mkdirp package through the abe API.
const mkdirp = Object.assign(
  (dir) => fs.promises.mkdir(dir, {recursive: true}),
  {sync: (dir) => fs.mkdirSync(dir, {recursive: true})},
)

// Kept for plugins that used the mkdirp package through the abe API.
const mkdirp = Object.assign(
  (dir) => fs.promises.mkdir(dir, {recursive: true}),
  {sync: (dir) => fs.mkdirSync(dir, {recursive: true})},
)

export {
  cmsData,
  cmsOperations,
  cmsTemplates,
  cmsReference,
  cmsStructure,
  cmsThemes,
  cmsMedia,
  coreUtils,
  cmsEditor,
  abeExtend,
  mkdirp,
  fs,
  Handlebars,
  clc,
  printInput,
  isAuthorized,
  abeImport,
  math,
  translate,
  printBlock,
  notEmpty,
  printJson,
  className,
  moduloIf,
  listPage,
  abeEngine,
  attrAbe,
  folders,
  cleanTab,
  printConfig,
  ifIn,
  ifCond,
  config,
  mongo,
  Manager,
  Page,
  User,
}

export {compileAbe}

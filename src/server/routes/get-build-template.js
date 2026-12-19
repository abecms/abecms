import pkg from '../../../package.json' with {type: 'json'}

import {Manager, coreUtils, config} from '../../cli/index.js'
import {builderState} from './build-template-utils.js'

// The template builder: blocks of the theme stacked into a new template
var route = function (req, res) {
  var manager = {}
  manager.home = {files: []}
  manager.list = Manager.instance.getStructureAndTemplates()
  manager.config = JSON.stringify(config)

  var EditorVariables = {
    user: res.user,
    slugs: Manager.instance.getSlugs(),
    abeUrl: '/abe/themes/',
    Locales: coreUtils.locales.instance.i18n,
    manager: manager,
    config: config,
    reference: Manager.instance.getReferences(),
    isBuildTemplate: true,
    abeVersion: pkg.version,
  }

  EditorVariables.builder = builderState()
  res.render('../views/build-template.html', EditorVariables)
}

export default route

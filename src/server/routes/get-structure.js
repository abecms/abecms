import pkg from '../../../package.json' with {type: 'json'}

import {Manager, cmsStructure, coreUtils, config} from '../../cli/index.js'

/**
 * This route returns the structure as HTML
 * @param  {[type]} req [description]
 * @param  {[type]} res [description]
 * @return {[type]}     [description]
 */
var route = function (req, res) {
  var manager = {}
  manager.home = {files: []}
  manager.list = Manager.instance.getStructureAndTemplates()
  manager.config = JSON.stringify(config)

  var structure = Manager.instance.getStructureAndTemplates().structure

  var EditorVariables = {
    user: res.user,
    slugs: Manager.instance.getSlugs(),
    abeUrl: '/abe/editor/',
    Locales: coreUtils.locales.instance.i18n,
    manager: manager,
    config: config,
    structure: structure,
    folders: cmsStructure.structure.folders(Manager.instance.pathStructure),
    isStructure: true,
    abeVersion: pkg.version,
  }
  res.render('../views/structure.html', EditorVariables)
}

export default route

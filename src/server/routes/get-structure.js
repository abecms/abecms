import pkg from '../../../package.json' with {type: 'json'}

import {Manager, cmsStructure, coreUtils, config} from '../../cli/index.js'

/**
 * This route returns the structure as HTML
 * @param  {[type]} req [description]
 * @param  {[type]} res [description]
 * @return {[type]}     [description]
 */
var route = async function (req, res) {
  var manager = {}
  manager.home = {files: []}
  manager.list = Manager.instance.getStructureAndTemplates()
  manager.config = JSON.stringify(config)

  var structure = Manager.instance.getStructureAndTemplates().structure

  var s2 = await cmsStructure.structure.list(Manager.instance.pathStructure)

  structure = JSON.stringify(structure).replace(
    new RegExp(config.root, 'g'),
    '',
  )

  var EditorVariables = {
    user: res.user,
    slugs: Manager.instance.getSlugs(),
    abeUrl: '/abe/editor/',
    Locales: coreUtils.locales.instance.i18n,
    manager: manager,
    config: config,
    structure: structure,
    // inlined in a <script>: no '<' (</script>) nor line separators
    s2: JSON.stringify(s2)
      .replace(/</g, '\\u003c')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029'),
    isStructure: true,
    abeVersion: pkg.version,
  }
  res.render('../views/structure.html', EditorVariables)
}

export default route

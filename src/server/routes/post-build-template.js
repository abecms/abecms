import fs from 'fs'
import path from 'path'

import {config, Manager} from '../../cli/index.js'
import {
  BLOCK,
  NAME,
  blockPartial,
  layoutFile,
  layoutRegion,
} from './build-template-utils.js'

const refuse = (res, status, message) =>
  res.status(status).json({success: 0, message})

// Writes a template: the layout, with its first region replaced by an import
// of each block's partial, in order
var route = function (req, res) {
  if (typeof res._header !== 'undefined' && res._header !== null) return

  const name = String(req.body.name ?? '')
  const blocks = String(req.body.partials ?? '')
    .split(',')
    .map((block) => block.replace(/^\/+/, ''))
    .filter(Boolean)

  // a name, optionally in sub-folders, and blocks that can neither leave the
  // partials folder nor break out of the generated abe tags
  if (!NAME.test(name)) {
    return refuse(res, 400, 'Use letters, digits, - and _ in the name')
  }
  if (blocks.length === 0) return refuse(res, 400, 'Add at least one block')
  if (!blocks.every((block) => BLOCK.test(block))) {
    return refuse(res, 400, 'invalid block')
  }
  const partials = blocks.map(blockPartial)
  const missing = blocks.filter((block, index) => partials[index] == null)
  if (missing.length) {
    return refuse(res, 404, `No partial for ${missing.join(', ')}`)
  }

  const layout = layoutFile()
  if (!fs.existsSync(layout)) {
    return refuse(res, 404, 'The theme has no layout template')
  }
  const text = fs.readFileSync(layout, 'utf8')
  const region = layoutRegion(text)
  if (!region) {
    return refuse(res, 422, 'The layout template has no region for blocks')
  }

  const file = path.join(
    Manager.instance.pathTemplates,
    name + '.' + config.files.templates.extension,
  )
  if (fs.existsSync(file)) {
    return refuse(res, 409, `The template ${name} already exists`)
  }

  const imports = partials
    .map((partial) => `{{abe type="import" file="${partial}"}}\n`)
    .join('')
  fs.mkdirSync(path.dirname(file), {recursive: true})
  // a function, so that $ in the imports is not read as a pattern
  fs.writeFileSync(
    file,
    text.replace(region, () => imports),
    {flag: 'wx'},
  )
  // the manager lists the templates with the structure
  Manager.instance.changed('structure')
  res.json({success: 1, template: name})
}

export default route

import fs from 'fs'
import path from 'path'

import {config, coreUtils, cmsData, Manager} from '../../cli/index.js'

// What the template builder works with: the blocks (partials that come with
// a .png preview), the templates that exist, and the layout the new
// templates are made from.

const extension = () => '.' + config.files.templates.extension
const toPosix = (value) => value.split(path.sep).join('/')

export const NAME = /^[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*$/
export const BLOCK = /^[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*\.png$/

export function layoutFile() {
  return path.join(Manager.instance.pathTemplates, 'layout' + extension())
}

// The layout's first region tag, where the blocks go, or null
export function layoutRegion(text) {
  return cmsData.regex.getTagAbeWithType(text, 'region')[0] ?? null
}

export function builderState() {
  const partials = Manager.instance.pathPartials
  const templates = Manager.instance.pathTemplates
  const blocks = coreUtils.file
    .getFilesSync(partials, true, '.png')
    .map((file) => toPosix(path.relative(partials, file)))
    .filter((block) => BLOCK.test(block))
    .sort((a, b) => a.localeCompare(b))
  const existing = coreUtils.file
    .getFilesSync(templates, true, extension())
    .map((file) => toPosix(path.relative(templates, file)))
    .map((file) => file.slice(0, -extension().length))
    .sort((a, b) => a.localeCompare(b))
  const layout = layoutFile()
  const text = fs.existsSync(layout) ? fs.readFileSync(layout, 'utf8') : null
  return {
    blocks,
    templates: existing,
    layout: text == null ? 'missing' : layoutRegion(text) ? 'ok' : 'no-region',
  }
}

// The partial a block previews, or null when it has none
export function blockPartial(block) {
  const html = block.replace(/\.png$/, '.html')
  const file = coreUtils.safePath.resolveInside(
    Manager.instance.pathPartials,
    html,
  )
  return file != null && fs.existsSync(file) ? html : null
}

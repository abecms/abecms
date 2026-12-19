import path from 'path'
import fs from 'fs'
import {config, coreUtils, cmsData, Manager} from '../../cli/index.js'

var route = function (req, res) {
  if (typeof res._header !== 'undefined' && res._header !== null) return

  if (req.body.name != null) {
    // a template name, optionally in sub-folders, and partial paths that can
    // neither leave the site nor break out of the generated abe tags
    const name = String(req.body.name)
    const partialsAr = String(req.body.partials || '')
      .split(',')
      .filter(Boolean)
    const safeName = /^[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*$/.test(name)
    const safePartials = partialsAr.every(
      (elt) => /^[A-Za-z0-9_./-]+$/.test(elt) && !elt.includes('..'),
    )
    if (!safeName || !safePartials) {
      return res.status(400).json({success: 0, message: 'invalid template'})
    }

    let partials = ''
    partialsAr.map(function (elt, index) {
      partials +=
        '{{abe type="import" file="' +
        elt.replace('.png', '.html').replace(/^\/+/g, '') +
        '"}}\n'
    })
    let file = path.join(
      Manager.instance.pathTemplates,
      '/layout.' + config.files.templates.extension,
    )
    let saveFile = path.join(
      Manager.instance.pathTemplates,
      '/' + req.body.name + '.' + config.files.templates.extension,
    )
    if (coreUtils.file.exist(file)) {
      let text = fs.readFileSync(file, 'utf8')
      let regions = cmsData.regex.getTagAbeWithType(text, 'region')
      if (regions.length > 0) {
        text = text.replace(regions[0], partials)
      }
      fs.mkdirSync(path.dirname(saveFile), {recursive: true})
      fs.writeFileSync(saveFile, text)
    }
  }
  res.set('Content-Type', 'application/json')
  res.send(JSON.stringify({success: 1}))
}

export default route

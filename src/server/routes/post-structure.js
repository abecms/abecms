import fs from 'fs'
import path from 'path'

import {config, cmsStructure, coreUtils} from '../../cli/index.js'

const TYPES = new Set(['add', 'rename', 'remove'])

// A folder of the structure, relative to the site root, or null when the
// value would leave the structure folder (or name the folder itself).
function structureFolder(value) {
  const base = path.join(config.root, config.structure.url)
  const target = coreUtils.safePath.resolveInside(base, value)
  if (target == null || target === path.resolve(base)) return null
  return path.join(config.structure.url, path.relative(base, target))
}

const exists = (folder) => fs.existsSync(path.join(config.root, folder))

// Answers the structure's folders after the change, so that the back office
// shows what is on disk
var route = function (req, res) {
  if (typeof res._header !== 'undefined' && res._header !== null) return

  const type = req.body.type
  const folderPath = structureFolder(req.body.folderPath)
  const oldFolderPath =
    type === 'rename' ? structureFolder(req.body.oldFolderPath) : null

  if (
    !TYPES.has(type) ||
    folderPath == null ||
    (type === 'rename' && oldFolderPath == null)
  ) {
    return res.status(400).json({success: 0, message: 'invalid folder'})
  }
  if (type === 'add' && exists(folderPath)) {
    return res.status(409).json({success: 0, message: 'this folder exists'})
  }
  if (type === 'rename' && !exists(oldFolderPath)) {
    return res.status(404).json({success: 0, message: 'no such folder'})
  }
  if (type === 'rename' && exists(folderPath)) {
    return res.status(409).json({success: 0, message: 'this folder exists'})
  }
  if (type === 'remove' && !exists(folderPath)) {
    return res.status(404).json({success: 0, message: 'no such folder'})
  }

  try {
    cmsStructure.structure.editStructure(type, folderPath, oldFolderPath)
  } catch (error) {
    return res.status(500).json({success: 0, message: error.message})
  }
  res.json({
    success: 1,
    folders: cmsStructure.structure.folders(
      path.join(config.root, config.structure.url),
    ),
  })
}

export default route

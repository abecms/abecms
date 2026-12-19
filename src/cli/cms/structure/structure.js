import {coreUtils, Manager} from '../../index.js'
import fs from 'fs-extra'
import path from 'path'

export function editStructure(type, folderPath, oldFolderPath = null) {
  if (type === 'add') coreUtils.file.addFolder(folderPath)
  else if (type === 'rename')
    coreUtils.file.renameFolder(oldFolderPath, folderPath)
  else coreUtils.file.removeFolder(folderPath)
  Manager.instance.changed('structure')

  return folderPath
}

/**
 * The folders of the structure as a tree, sorted by name: what the back
 * office edits. Files and hidden folders are left out.
 * @param {string} dir
 * @returns {{name: string, children: any[]}[]}
 */
export function folders(dir) {
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir, {withFileTypes: true})
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({name, children: folders(path.join(dir, name))}))
}

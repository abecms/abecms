import type {Folder} from './types'

// The structure's folders are named by their path from the structure root,
// with '/' between levels, as the server expects them

export const join = (parent: string, name: string) =>
  parent ? `${parent}/${name}` : name

export const parentOf = (path: string) =>
  path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : ''

export const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1)

export function childrenAt(folders: Folder[], path: string): Folder[] | null {
  if (!path) return folders
  let level = folders
  for (const name of path.split('/')) {
    const folder = level.find((entry) => entry.name === name)
    if (!folder) return null
    level = folder.children
  }
  return level
}

export function allPaths(folders: Folder[], parent = ''): string[] {
  return folders.flatMap((folder) => {
    const path = join(parent, folder.name)
    return [path, ...allPaths(folder.children, path)]
  })
}

export function countFolders(folders: Folder[]): number {
  return folders.reduce((n, folder) => n + 1 + countFolders(folder.children), 0)
}

// Why a folder name cannot be used in this parent, or null when it can
export function nameError(
  folders: Folder[],
  parent: string,
  name: string,
  current?: string,
): string | null {
  const trimmed = name.trim()
  if (!trimmed) return 'Enter a name'
  if (trimmed === '.' || trimmed === '..' || /[/\\\0]/.test(trimmed)) {
    return 'A name cannot contain / or \\, nor be . or ..'
  }
  if (trimmed.startsWith('.')) return 'A name cannot start with a dot'
  const siblings = childrenAt(folders, parent) ?? []
  if (
    trimmed !== current &&
    siblings.some((folder) => folder.name === trimmed)
  ) {
    return 'This folder already exists here'
  }
  return null
}

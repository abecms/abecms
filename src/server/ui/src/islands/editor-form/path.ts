import slugify from 'slugify'

import type {Folder} from './types'

// The path of a post, as the classic form made it (FormCreate.js): the
// folders picked, then the template's slug pattern filled with the path
// fields and slugified

function isObject(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value)
}

const PART = /^([^[\]]+)((?:\[\d+\])*)$/

// A value of the pattern, as "title", "author.name" or "year[0].label". An
// index into a value that is not a list reads the value itself: a source
// with one value picked may hold the entry or a list of one entry.
export function lookup(values: unknown, expression: string): unknown {
  let target = values
  for (const part of expression.split('.')) {
    const match = PART.exec(part)
    if (!match || !isObject(target) || !Object.hasOwn(target, match[1])) {
      return undefined
    }
    target = target[match[1]]
    for (const index of match[2].match(/\d+/g) ?? []) {
      if (Array.isArray(target)) target = target[Number(index)]
    }
  }
  return target
}

// the characters Handlebars escaped and the classic form then dropped
const ESCAPED = /['"`=&<>]/g
const MUSTACHE = /\{\{\{?\s*([^{}\s]+)\s*\}?\}\}/g

export function renderSlug(pattern: string, values: unknown): string {
  return pattern
    .replace(MUSTACHE, (_, expression: string) => {
      const value = lookup(values, expression)
      if (value == null || typeof value === 'object') return ''
      return String(value).replace(ESCAPED, '')
    })
    .replace(/\{\{[^}]*\}\}/g, '')
}

const REMOVE = /[$*+~.()'"!:@§^,;]/g

// The new path, without the extension, as the operations routes take it:
// "articles/2026/my-title". Empty when the pattern gives no name.
export function postPath(
  folders: string[],
  pattern: string,
  values: unknown,
): string {
  const segments = renderSlug(pattern, values)
    .split('/')
    .map((segment) => slugify(segment, {remove: REMOVE}))
    .filter(Boolean)
  if (segments.length === 0) return ''
  return [...folders.filter(Boolean), ...segments].join('/')
}

// The post's URL the server makes from a path: its name in lower case,
// with the site's extension
export function linkOf(path: string, extension: string): string {
  const segments = path.split('/')
  segments.push(`${segments.pop()?.toLowerCase() ?? ''}${extension}`)
  return `/${segments.join('/')}`
}

export function extensionOf(link: string): string {
  return /\.[^./]+$/.exec(link)?.[0] ?? '.html'
}

// The folders of each level, from the top: the first level, then the
// subfolders of each folder picked. The folders picked that are not in the
// tree are dropped, with the ones below them.
export function folderLevels(
  tree: Folder[],
  picked: string[],
): {levels: Folder[][]; picked: string[]} {
  const levels: Folder[][] = []
  const kept: string[] = []
  let options = tree
  for (let index = 0; options.length > 0; index++) {
    levels.push(options)
    const folder = options.find((option) => option.name === picked[index])
    if (!folder) break
    kept.push(folder.name)
    options = folder.folders
  }
  return {levels, picked: kept}
}

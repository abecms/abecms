// The blocks stacked in the template being built, in order. The same block
// can be used twice, so each entry has its own key.

export type Entry = {key: number; block: string}

export const NAME = /^[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*$/

// 'blocks/text-columns.png' is shown as 'text columns', in 'blocks'
export const blockLabel = (block: string) =>
  block
    .replace(/\.png$/, '')
    .split('/')
    .pop()!
    .replace(/[-_]/g, ' ')

export const blockFolder = (block: string) =>
  block.includes('/') ? block.slice(0, block.lastIndexOf('/')) : ''

export function insert<T>(list: T[], index: number, item: T): T[] {
  const at = Math.max(0, Math.min(index, list.length))
  return [...list.slice(0, at), item, ...list.slice(at)]
}

// Moves the item at `from` so that it ends up before the item that was at
// `to` (or last, when `to` is the length of the list)
export function move<T>(list: T[], from: number, to: number): T[] {
  if (from < 0 || from >= list.length) return list
  const item = list[from]
  const rest = [...list.slice(0, from), ...list.slice(from + 1)]
  return insert(rest, to > from ? to - 1 : to, item)
}

// Why the template cannot be named so, or null when it can
export function templateNameError(
  name: string,
  templates: string[],
): string | null {
  if (!name) return 'Enter a name'
  if (!NAME.test(name)) {
    return 'Use letters, digits, - and _, with / between folders'
  }
  if (templates.includes(name)) return 'A template with this name exists'
  return null
}

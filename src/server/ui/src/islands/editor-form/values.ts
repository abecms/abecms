import type {Field, ListSection, Post, Schema} from './types'

// What the form edits: a string per field, or the entries picked from a
// source; and the items of each list

export type FieldValue = string | unknown[]

export type Values = Record<string, FieldValue>

export type Row = {
  // stable id of the item while the form is open
  id: string
  // the item's index in the post when the form opened, null for a new one:
  // the values of the item the form does not edit are kept from it
  origin: number | null
  values: Values
}

export type Lists = Record<string, Row[]>

export function fieldsOf(schema: Schema): Field[] {
  return schema.tabs.flatMap((tab) =>
    tab.sections.flatMap((section) =>
      section.kind === 'fields' ? section.fields : [],
    ),
  )
}

export function listsOf(schema: Schema): ListSection[] {
  return schema.tabs.flatMap((tab) =>
    tab.sections.filter(
      (section): section is ListSection => section.kind === 'list',
    ),
  )
}

export function initialValue(value: unknown): string {
  if (value == null) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  return JSON.stringify(value)
}

export function toFieldValue(field: Field, value: unknown): FieldValue {
  if (field.type === 'source') {
    if (value == null || value === '') return []
    return Array.isArray(value) ? value : [value]
  }
  return initialValue(value)
}

export function emptyValue(field: Field): FieldValue {
  return field.type === 'source' ? [] : ''
}

export function isEmpty(value: FieldValue | undefined): boolean {
  if (value == null) return true
  return Array.isArray(value) ? value.length === 0 : value.trim() === ''
}

export function initialValues(fields: Field[]): Values {
  return Object.fromEntries(
    fields.map((field) => [field.key, toFieldValue(field, field.value)]),
  )
}

let rowCount = 0
const rowId = () => `row-${++rowCount}`

export function initialRows(list: ListSection): Row[] {
  return list.items.map((item, index) => ({
    id: rowId(),
    origin: index,
    values: Object.fromEntries(
      list.fields.map((field) => [
        field.key,
        toFieldValue(field, item[field.key]),
      ]),
    ),
  }))
}

export function newRow(list: ListSection): Row {
  return {
    id: rowId(),
    origin: null,
    values: Object.fromEntries(
      list.fields.map((field) => [field.key, emptyValue(field)]),
    ),
  }
}

export function moveRow(rows: Row[], from: number, to: number): Row[] {
  if (to < 0 || to >= rows.length || from === to) return rows
  const next = [...rows]
  const [row] = next.splice(from, 1)
  next.splice(to, 0, row)
  return next
}

// The choices of a checkbox field, stored as "a, b"
export function choices(value: string): string[] {
  return value
    .split(',')
    .map((choice) => choice.trim())
    .filter(Boolean)
}

export function joinChoices(selected: string[], options: string[]): string {
  return options.filter((option) => selected.includes(option)).join(', ')
}

const UNSAFE = new Set(['__proto__', 'prototype', 'constructor'])

function isObject(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value)
}

export function getPath(post: unknown, path: string): unknown {
  let target: unknown = post
  for (const key of path.split('.')) {
    if (!isObject(target)) return undefined
    target = target[key]
  }
  return target
}

export function setPath(post: Post, path: string, value: unknown) {
  const keys = path.split('.')
  if (keys.some((key) => key === '' || UNSAFE.has(key))) return
  let target: Record<string, unknown> = post
  for (const key of keys.slice(0, -1)) {
    if (!isObject(target[key])) target[key] = {}
    target = target[key] as Record<string, unknown>
  }
  target[keys[keys.length - 1]] = value
}

export function deletePath(post: Post, path: string) {
  const keys = path.split('.')
  let target: unknown = post
  for (const key of keys.slice(0, -1)) {
    if (!isObject(target)) return
    target = target[key]
  }
  if (isObject(target)) delete target[keys[keys.length - 1]]
}

// The name of an image's thumbnail, as the upload names it: photo.jpg
// gives photo_300x200.jpg
export function thumbName(path: string, size: string): string {
  return path.replace(/\.(jpg|jpeg|png|gif|svg|webp)$/i, `_${size}.$1`)
}

// Writes a field's value in an object: the post, or an item of a list
function writeField(target: Post, field: Field, value: FieldValue) {
  if (field.type === 'source') {
    const picked = Array.isArray(value) ? value : []
    setPath(
      target,
      field.key,
      field.source?.mode === 'select' ? (picked[0] ?? '') : picked,
    )
    return
  }
  const text = typeof value === 'string' ? value : ''
  if ((field.type === 'checkbox' || field.type === 'radio') && !text) {
    deletePath(target, field.key)
    return
  }
  setPath(target, field.key, text)
  if (field.type === 'image' && text) {
    for (const size of field.thumbs) {
      setPath(target, `${field.key}_${size}`, thumbName(text, size))
    }
  }
}

/**
 * The post to send: a copy of the post with the fields and lists the user
 * changed. Fields left alone keep their value as it is, whatever its type.
 * A choice field with nothing chosen loses its key, and a list loses its
 * empty items, as in the classic form.
 */
export function applyValues(
  post: Post,
  fields: Field[],
  values: Values,
  changed: Set<string>,
  lists: ListSection[] = [],
  rows: Lists = {},
): Post {
  const result = structuredClone(post)
  delete result.abe_source
  for (const field of fields) {
    if (!changed.has(field.key)) continue
    writeField(result, field, values[field.key] ?? emptyValue(field))
  }
  for (const list of lists) {
    if (!changed.has(list.name)) continue
    const stored = Array.isArray(post[list.name])
      ? (post[list.name] as unknown[])
      : []
    const items = (rows[list.name] ?? [])
      .filter((row) =>
        list.fields.some((field) => !isEmpty(row.values[field.key])),
      )
      .map((row) => {
        const original =
          row.origin != null && isObject(stored[row.origin])
            ? structuredClone(stored[row.origin] as Post)
            : {}
        for (const field of list.fields) {
          writeField(
            original,
            field,
            row.values[field.key] ?? emptyValue(field),
          )
        }
        return original
      })
    result[list.name] = items
  }
  return result
}

// Saving a draft or rejecting does not need the required fields, as in the
// classic form
export function checksRequired(status: string): boolean {
  return status !== 'draft' && status !== 'reject'
}

// The id of a field of a list item, to mark it
export function itemId(list: string, row: string, key: string) {
  return `${list}[${row}].${key}`
}

export type Missing = {id: string; label: string; field: Field}

export function missingRequired(
  fields: Field[],
  values: Values,
  lists: ListSection[] = [],
  rows: Lists = {},
): Missing[] {
  const missing: Missing[] = fields
    .filter(
      (field) =>
        field.required && !field.readOnly && isEmpty(values[field.key]),
    )
    .map((field) => ({id: field.key, label: field.label, field}))
  for (const list of lists) {
    for (const row of rows[list.name] ?? []) {
      for (const field of list.fields) {
        if (
          field.required &&
          !field.readOnly &&
          isEmpty(row.values[field.key])
        ) {
          missing.push({
            id: itemId(list.name, row.id, field.key),
            label: `${list.title}: ${field.label}`,
            field,
          })
        }
      }
    }
  }
  return missing
}

/* ------------------------------------------------------------------------ */
/* Sources                                                                   */
/* ------------------------------------------------------------------------ */

export function sameEntry(a: unknown, b: unknown): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b)
}

const VARIABLE = /\{\{(.*?)\}\}/g

/**
 * The label of a source entry, as the server makes it
 * (src/cli/cms/editor/handlebars/sourceAttr.js): the display filled with
 * the entry's values, "{{name}} ({{city}})", or the value at a key, "name".
 */
export function labelOf(entry: unknown, display: string | null): string {
  let label: unknown = entry
  if (display != null && display !== '') {
    const keys = [...display.matchAll(VARIABLE)].map((match) => match[1])
    if (keys.length === 0) {
      label = getPath(entry, display)
      if (label === undefined) label = display
    } else {
      label = display.replace(VARIABLE, (_, key: string) =>
        initialValue(getPath(entry, key)),
      )
    }
  }
  if (typeof label === 'string') return label
  if (label == null) return ''
  return typeof label === 'object' ? JSON.stringify(label) : String(label)
}

// A remote source's URL with the post's values in its {{variables}}
export function fillUrl(url: string, post: Post): string {
  return url.replace(VARIABLE, (_, key: string) =>
    encodeURIComponent(initialValue(getPath(post, key.trim()))),
  )
}

/* ------------------------------------------------------------------------ */
/* Dates                                                                     */
/* ------------------------------------------------------------------------ */

// Dates are stored in the field's format (DD/MM/YYYY by default); the date
// input works with YYYY-MM-DD. Formats with other tokens than YYYY, MM and
// DD are edited as text.

const TOKENS = /YYYY|MM|DD/g

function pattern(format: string): RegExp | null {
  const rest = format.replace(TOKENS, '')
  if (/[A-Za-z]/.test(rest)) return null
  const source = format
    .split(TOKENS)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'))
    .reduce(
      (out, part, index, parts) =>
        out + part + (index < parts.length - 1 ? '(\\d+)' : ''),
      '',
    )
  return new RegExp(`^${source}$`)
}

export const DEFAULT_DATE_FORMAT = 'DD/MM/YYYY'

export function dateEditable(format: string): boolean {
  const tokens: string[] = format.match(TOKENS) ?? []
  return (
    pattern(format) != null &&
    ['YYYY', 'MM', 'DD'].every((token) => tokens.includes(token))
  )
}

export function toIsoDate(value: string, format: string): string {
  const regexp = pattern(format)
  const match = regexp?.exec(value.trim())
  if (!match) return ''
  const tokens = format.match(TOKENS) ?? []
  const parts: Record<string, string> = {}
  tokens.forEach((token, index) => {
    parts[token] = match[index + 1]
  })
  const year = parts.YYYY
  const month = parts.MM?.padStart(2, '0')
  const day = parts.DD?.padStart(2, '0')
  if (!/^\d{4}$/.test(year ?? '') || !month || !day) return ''
  return `${year}-${month}-${day}`
}

export function fromIsoDate(iso: string, format: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) return ''
  const parts: Record<string, string> = {
    YYYY: match[1],
    MM: match[2],
    DD: match[3],
  }
  return format.replace(TOKENS, (token) => parts[token])
}

export function tabLabel(name: string): string {
  if (name === 'default') return 'Content'
  if (name === 'slug') return 'Path'
  return name.charAt(0).toUpperCase() + name.slice(1)
}

export function workflowLabel(status: string): string {
  switch (status) {
    case 'save':
      return 'Save'
    case 'edit':
      return 'Edit'
    case 'reject':
      return 'Reject'
    case 'publish':
      return 'Publish'
    default:
      return `Submit to ${status}`
  }
}

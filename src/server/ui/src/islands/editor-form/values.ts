import type {Field, Post, Schema} from './types'

// What the form edits: one string per field, by key

export type Values = Record<string, string>

export function fieldsOf(schema: Schema): Field[] {
  return schema.tabs.flatMap((tab) =>
    tab.sections.flatMap((section) =>
      section.kind === 'fields' ? section.fields : [],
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

export function initialValues(fields: Field[]): Values {
  return Object.fromEntries(
    fields.map((field) => [field.key, initialValue(field.value)]),
  )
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

/**
 * The post to send: a copy of the post with the fields the user changed.
 * Fields left alone keep their value as it is, whatever its type. A choice
 * field with nothing chosen loses its key, as in the classic form.
 */
export function applyValues(
  post: Post,
  fields: Field[],
  values: Values,
  changed: Set<string>,
): Post {
  const result = structuredClone(post)
  delete result.abe_source
  for (const field of fields) {
    if (!changed.has(field.key)) continue
    const value = values[field.key] ?? ''
    if ((field.type === 'checkbox' || field.type === 'radio') && !value) {
      deletePath(result, field.key)
    } else {
      setPath(result, field.key, value)
    }
  }
  return result
}

// Saving a draft or rejecting does not need the required fields, as in the
// classic form
export function checksRequired(status: string): boolean {
  return status !== 'draft' && status !== 'reject'
}

export function missingRequired(fields: Field[], values: Values): Field[] {
  return fields.filter(
    (field) =>
      field.required && !field.readOnly && !(values[field.key] ?? '').trim(),
  )
}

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

import {abeExtend, cmsData, User} from '../../index.js'
import {prepareDisplay} from './handlebars/sourceAttr.js'

/**
 * The post editor's form as data, for the back office's React form: the
 * tabs, and in each tab its sections, in the order of Form.orderBlock(). It
 * replaces the HTML printBlock/printInput write for the classic form.
 *
 * A section is a block of fields, a group, a single field, or a list (the
 * fields of an {{#each}}, once per item). The path tab is not edited by the
 * React form yet: it is described as unsupported, and its values stay in
 * the post as they are.
 */

// The field types the React form edits, from the abe tag's type
const TYPES = [
  'rich',
  'file',
  'textarea',
  'link',
  'image',
  'date',
  'checkbox',
  'radio',
]

export function fieldType(params) {
  if (params.source != null) return 'source'
  const type = String(params.type || 'text')
  return TYPES.find((name) => type.indexOf(name) >= 0) ?? 'text'
}

const optional = (value) => (value == null || value === '' ? null : value)

const list = (value) =>
  value == null || value === ''
    ? []
    : String(value)
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean)

const yes = (value) => value === true || value === 'true'

function maxLengthOf(params) {
  const maxLength = parseInt(params['max-length'], 10)
  return Number.isNaN(maxLength) ? null : maxLength
}

/**
 * What a field with a source picks from:
 * - select: one value from a list;
 * - multiple: several values from a list;
 * - autocomplete: values searched by typing, in the list or at a URL (the
 *   typed text is appended to it).
 * A choice is the source's entry (a string or an object) and its label,
 * made from the field's display attribute.
 */
export function sourceOf(params) {
  const maxLength = maxLengthOf(params)
  const source = params.source
  const remote =
    typeof source === 'string' && cmsData.sql.getSourceType(source) === 'url'
      ? source
      : null
  const entries = Array.isArray(source)
    ? source
    : source != null && remote == null && source !== ''
      ? [source]
      : []
  const display = optional(params.display)
  const choices = entries.map((entry) => ({
    value: entry,
    label: labelOf(entry, display),
  }))
  const autocomplete = yes(params.autocomplete)
  const multiple = maxLength == null || maxLength > 1
  return {
    mode: autocomplete ? 'autocomplete' : multiple ? 'multiple' : 'select',
    choices,
    remote,
    display,
    // the prefilled values can be asked again from the source
    refresh:
      autocomplete && yes(params.prefill) && params.sourceString
        ? {
            sourceString: params.sourceString,
            prefillQuantity: params['prefill-quantity'] ?? null,
          }
        : null,
  }
}

// The label of a source entry: its display attribute filled with the
// entry's values ({{name}} or name), or the entry itself
export function labelOf(entry, display) {
  const label = display == null ? entry : prepareDisplay(entry, display)
  if (typeof label === 'string') return label
  if (label == null) return ''
  return typeof label === 'object' ? JSON.stringify(label) : String(label)
}

function sourceValue(value) {
  if (value == null || value === '') return []
  return Array.isArray(value) ? value : [value]
}

export function toField(params, canEdit) {
  params = abeExtend.hooks.instance.trigger('beforeEditorInput', params)
  let value = params.value
  if (value == null && params.defaultValue != null) value = params.defaultValue
  const type = fieldType(params)
  const field = {
    key: params.key,
    type,
    label: params.desc || params.key,
    required: yes(params.required),
    placeholder: params.placeholder || '',
    hint: optional(params.hint),
    maxLength: maxLengthOf(params),
    reload: yes(params.reload),
    visible: params.visible !== false && params.visible !== 'false',
    format: optional(params.format),
    options: list(params.options),
    thumbs: list(params.thumbs),
    keepName: yes(params.keepName),
    toolbar: optional(params.toolbar),
    readOnly: !canEdit,
    value: type === 'source' ? sourceValue(value) : (value ?? ''),
  }
  if (type === 'source') {
    field.source = sourceOf(params)
    // a source with nothing to pick from cannot be changed, as in the
    // classic form
    if (field.source.choices.length === 0 && field.source.remote == null) {
      field.readOnly = true
    }
  }
  return field
}

const ITEM = /^([^[]+)\[(\d+)\]\.(.+)$/

/**
 * The fields of a list ({{#each name}}): the form has them once per item,
 * with keys like name[2].label. The list keeps the fields of one item, with
 * keys relative to the item (label), and the values of each item.
 */
function toList(items, json, canEdit) {
  const name = items[0].key.split('[')[0]
  const byIndex = new Map()
  for (const item of items) {
    const match = ITEM.exec(item.key)
    if (!match) continue
    const index = Number(match[2])
    if (!byIndex.has(index)) byIndex.set(index, [])
    // the editor numbers the labels of an item ("URL 0"): the list does
    const desc =
      typeof item.desc === 'string'
        ? item.desc.replace(new RegExp(` ${index}$`), '')
        : item.desc
    byIndex.get(index).push({...item, key: match[3], desc})
  }
  const indexes = [...byIndex.keys()].sort((a, b) => a - b)
  const template = (byIndex.get(indexes[0]) ?? []).filter(
    (item) => item.editable !== false,
  )
  const fields = template.map((item) => toField({...item}, canEdit))
  const stored = Array.isArray(json?.[name]) ? json[name] : []
  const values = stored.length
    ? indexes.map((index) =>
        Object.fromEntries(
          (byIndex.get(index) ?? [])
            .filter((item) => item.editable !== false)
            .map((item) => {
              const field = toField({...item}, canEdit)
              return [field.key, field.value]
            }),
        ),
      )
    : []
  // the template carries no value
  for (const field of fields) {
    field.value = field.type === 'source' ? [] : ''
  }
  return {kind: 'list', name, title: name, fields, items: values}
}

/**
 * @param {Record<string, Record<string, any[]>>} form what Form.orderBlock()
 *   returns: tab name, then block name, then the fields of the block
 * @param {{user?: any, status?: string, json?: any}} context
 */
export function toSchema(form, {user, status, json} = {}) {
  const workflow = user?.role?.workflow ?? ''
  const canEdit = User.utils.isUserAllowedOnRoute(
    workflow,
    `/abe/operations/edit/${status}`,
  )
  const tabs = []

  for (const [tab, blocks] of Object.entries(form ?? {})) {
    if (blocks == null) continue
    if (tab === 'slug') {
      tabs.push({
        name: tab,
        sections: [
          {
            kind: 'unsupported',
            title: 'Path and template',
            reason: 'slug',
            keys: [],
          },
        ],
      })
      continue
    }

    const sections = []
    let group = null
    for (const items of Object.values(blocks)) {
      const first = items[0]
      if (first == null) continue

      if (first.key.indexOf('[') > -1) {
        group = null
        const section = toList(items, json, canEdit)
        if (section.fields.length > 0) sections.push(section)
        continue
      }

      // fields of a block (key "block.field") make one card
      if (first.block != null && first.block !== '') {
        group = null
        const fields = items.filter((item) => item.editable !== false)
        if (fields.length === 0) continue
        sections.push(section(first.group ?? first.block, fields, canEdit))
        continue
      }

      // single fields: consecutive ones of a group share a card
      if (first.editable === false) continue
      if (first.firstgroup) {
        group = section(first.group, [], canEdit)
        sections.push(group)
      }
      const target = group ?? section(null, [], canEdit)
      if (target !== group) sections.push(target)
      target.fields.push(toField(first, canEdit))
      if (first.lastgroup) group = null
    }
    tabs.push({name: tab, sections})
  }

  return {tabs, readOnly: !canEdit}
}

function section(title, items, canEdit) {
  return {
    kind: 'fields',
    title: title ?? null,
    fields: items.map((item) => toField(item, canEdit)),
  }
}

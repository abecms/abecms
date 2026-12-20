import {abeExtend, User} from '../../index.js'

/**
 * The post editor's form as data, for the back office's React form: the
 * tabs, and in each tab its sections of fields, in the order of
 * Form.orderBlock(). It replaces the HTML printBlock/printInput write for the
 * classic form.
 *
 * Fields the React form cannot edit yet (lists, sources, the slug tab) are
 * described as unsupported sections: their values stay in the post as they
 * are, and the form tells where to edit them.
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

export function toField(params, canEdit) {
  params = abeExtend.hooks.instance.trigger('beforeEditorInput', params)
  let value = params.value
  if (value == null && params.defaultValue != null) value = params.defaultValue
  const maxLength = parseInt(params['max-length'], 10)
  return {
    key: params.key,
    type: fieldType(params),
    label: params.desc || params.key,
    required: yes(params.required),
    placeholder: params.placeholder || '',
    hint: optional(params.hint),
    maxLength: Number.isNaN(maxLength) ? null : maxLength,
    reload: yes(params.reload),
    visible: params.visible !== false && params.visible !== 'false',
    format: optional(params.format),
    options: list(params.options),
    thumbs: list(params.thumbs),
    toolbar: optional(params.toolbar),
    readOnly: !canEdit,
    value: value ?? '',
  }
}

/**
 * @param {Record<string, Record<string, any[]>>} form what Form.orderBlock()
 *   returns: tab name, then block name, then the fields of the block
 * @param {{user?: any, status?: string}} context
 */
export function toSchema(form, {user, status} = {}) {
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
        sections.push({
          kind: 'unsupported',
          title: first.key.split('[')[0],
          reason: 'list',
          keys: items.map((item) => item.key),
        })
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
      addField(target, first, canEdit)
      if (first.lastgroup) group = null
    }
    tabs.push({name: tab, sections})
  }

  return {tabs, readOnly: !canEdit}
}

function section(title, items, canEdit) {
  const result = {kind: 'fields', title: title ?? null, fields: []}
  items.forEach((item) => addField(result, item, canEdit))
  return result
}

// A field with a source (a list to pick from) is not edited by the React
// form yet: it gets a section of its own that says so
function addField(target, params, canEdit) {
  const field = toField(params, canEdit)
  if (field.type === 'source') {
    target.unsupported = (target.unsupported ?? []).concat({
      key: field.key,
      label: field.label,
      reason: 'source',
    })
    return
  }
  target.fields.push(field)
}

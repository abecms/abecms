import Handlebars from 'handlebars'

import {cmsData, config} from '../../'
import encodeAbeTagAsComment from './encodeAbeTagAsComment'

/**
 * AST-based preparation of an Abe template.
 *
 * The historical pipeline (prepare.js) rewrites the template with a series of
 * regular expressions applied to the whole text. This module does the same job
 * in one pass:
 *
 *  1. Handlebars parses the template once. Every {{abe ...}} tag comes with its
 *     exact position, its attributes already split, and the {{#each}} blocks it
 *     really belongs to.
 *  2. A small HTML scanner walks the text once and tells, for every mustache,
 *     whether it sits in text, in an attribute value (and which one), in a
 *     <script>/<style> or in an HTML comment.
 *  3. Every change is recorded as an edit {start, end, text} and all edits are
 *     applied in a single pass from the end of the text to its start.
 *
 * The produced markers follow the contract the editor front end reads
 * (src/server/public/abecms/scripts): `<!--ABE data-abe-<id>="<id>" --->`
 * comments, `data-abe-attr-<id>` / `data-abe-<id>` attributes,
 * `data-abe-block` attributes and `<!-- [[key]] ... -->` item templates.
 *
 * prepareTemplate returns null when Handlebars cannot parse the template: the
 * caller then falls back to the historical pipeline.
 */

// Types that receive a text marker in the editor. The historical pattern used a
// character class ([text|rich|...]+) instead of an alternation, which also
// matched `link` and `data`: they are kept here explicitly so that the editor
// keeps working the same way for them.
function textMarkerTypes() {
  return new Set([...Object.keys(config.abeTags || {}), 'link', 'data'])
}

const VOID_ELEMENTS_RAWTEXT = new Set(['script', 'style'])
const RCDATA_ELEMENTS = new Set(['title', 'textarea'])

/* ------------------------------------------------------------------------ */
/* Positions                                                                 */
/* ------------------------------------------------------------------------ */

function lineStarts(text) {
  const starts = [0]
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 10) starts.push(i + 1)
  }
  return starts
}

function offsetOf(starts, pos) {
  return starts[pos.line - 1] + pos.column
}

/**
 * End offset of the mustache that starts at `start` (text[start] === '{').
 * String literals are skipped, so that `display="{{title}}"` does not end the
 * tag early. Handles {{!-- --}} comments and {{{{raw}}}} blocks.
 */
function mustacheEnd(text, start) {
  if (text.startsWith('{{!--', start)) {
    const end = text.indexOf('--}}', start + 5)
    return end < 0 ? text.length : end + 4
  }
  if (text.startsWith('{{!', start)) {
    const end = text.indexOf('}}', start + 3)
    return end < 0 ? text.length : end + 2
  }
  let braces = 0
  while (text[start + braces] === '{') braces++
  let i = start + braces
  let quote = null
  while (i < text.length) {
    const c = text[i]
    if (quote) {
      if (c === quote) quote = null
    } else if (c === '"' || c === "'") {
      quote = c
    } else if (c === '}' && text.startsWith('}}', i)) {
      let j = i
      while (text[j] === '}') j++
      return j
    }
    i++
  }
  return text.length
}

/* ------------------------------------------------------------------------ */
/* AST collection                                                            */
/* ------------------------------------------------------------------------ */

function hashValue(pair, text, starts) {
  const v = pair.value
  switch (v.type) {
    case 'StringLiteral':
      return v.value
    case 'NumberLiteral':
    case 'BooleanLiteral':
      return String(v.value)
    case 'PathExpression':
      return v.original
    default:
      return text.slice(
        offsetOf(starts, v.loc.start),
        offsetOf(starts, v.loc.end),
      )
  }
}

/**
 * Walk the AST and collect the abe tags and the {{#each}} blocks with their
 * offsets and their real nesting.
 */
function collect(ast, text, starts) {
  const tags = []
  const eaches = []

  function walk(program, stack) {
    if (!program || !program.body) return
    for (const node of program.body) {
      if (node.type === 'MustacheStatement') {
        if (node.path && node.path.original === 'abe') {
          const hash = {}
          const pairs = {}
          for (const pair of (node.hash && node.hash.pairs) || []) {
            hash[pair.key] = hashValue(pair, text, starts)
            pairs[pair.key] = {
              start: offsetOf(starts, pair.loc.start),
              end: offsetOf(starts, pair.loc.end),
            }
          }
          tags.push({
            start: offsetOf(starts, node.loc.start),
            end: offsetOf(starts, node.loc.end),
            hash,
            pairs,
            each: stack[stack.length - 1] || null,
          })
        }
      } else if (node.type === 'BlockStatement') {
        const start = offsetOf(starts, node.loc.start)
        const end = offsetOf(starts, node.loc.end)
        const isEach =
          node.path &&
          node.path.original === 'each' &&
          node.params[0] &&
          node.params[0].type === 'PathExpression'
        if (isEach) {
          const each = {
            start,
            end,
            openEnd: mustacheEnd(text, start),
            closeStart: text.lastIndexOf('{{', end - 1),
            path: node.params[0].original,
            parent: stack[stack.length - 1] || null,
          }
          eaches.push(each)
          walk(node.program, stack.concat(each))
          walk(node.inverse, stack)
        } else {
          walk(node.program, stack)
          walk(node.inverse, stack)
        }
      }
    }
  }

  walk(ast, [])
  return {tags, eaches}
}

/* ------------------------------------------------------------------------ */
/* HTML context scanner                                                      */
/* ------------------------------------------------------------------------ */

const isTagNameStart = (c) => /[A-Za-z]/.test(c)
const isSpace = (c) =>
  c === ' ' || c === '\n' || c === '\t' || c === '\r' || c === '\f'

/**
 * One pass over the template. Returns:
 *  - contexts: Map(mustache start offset -> {kind, attr, insertAt})
 *    kind is text | attr | raw | comment | tag
 *  - elements: offsets just after the name of every element start tag
 */
function scan(text) {
  const contexts = new Map()
  const elements = []
  let i = 0
  const n = text.length

  // Skip a mustache, recording its context. Returns the offset after it.
  function mustache(at, ctx) {
    contexts.set(at, ctx)
    return mustacheEnd(text, at)
  }

  while (i < n) {
    if (text.startsWith('{{', i)) {
      i = mustache(i, {kind: 'text'})
      continue
    }
    if (text.startsWith('<!--', i)) {
      const end = text.indexOf('-->', i + 4)
      const stop = end < 0 ? n : end + 3
      let j = i + 4
      while (j < stop) {
        if (text.startsWith('{{', j)) j = mustache(j, {kind: 'comment'})
        else j++
      }
      i = stop
      continue
    }
    if (text[i] === '<' && isTagNameStart(text[i + 1] || '')) {
      // Element start tag
      let j = i + 1
      while (j < n && /[A-Za-z0-9:_-]/.test(text[j])) j++
      const name = text.slice(i + 1, j).toLowerCase()
      const insertAt = j
      elements.push(insertAt)
      // Attributes
      while (j < n && text[j] !== '>') {
        if (text.startsWith('{{', j)) {
          j = mustache(j, {kind: 'tag', insertAt})
          continue
        }
        if (isSpace(text[j]) || text[j] === '/') {
          j++
          continue
        }
        // attribute name
        const nameStart = j
        while (
          j < n &&
          !isSpace(text[j]) &&
          text[j] !== '=' &&
          text[j] !== '>' &&
          !text.startsWith('{{', j)
        ) {
          j++
        }
        const attr = text.slice(nameStart, j)
        while (j < n && isSpace(text[j])) j++
        if (text[j] !== '=') continue
        j++
        while (j < n && isSpace(text[j])) j++
        const quote = text[j] === '"' || text[j] === "'" ? text[j] : null
        if (quote) j++
        while (j < n) {
          if (text.startsWith('{{', j)) {
            j = mustache(j, {kind: 'attr', attr, insertAt})
            continue
          }
          if (quote ? text[j] === quote : isSpace(text[j]) || text[j] === '>')
            break
          j++
        }
        if (quote && text[j] === quote) j++
      }
      i = j + 1
      if (VOID_ELEMENTS_RAWTEXT.has(name) || RCDATA_ELEMENTS.has(name)) {
        // Text up to the closing tag. In <script>/<style> mustaches are
        // "raw" (marked with /* */ comments). In <title>/<textarea> the
        // browser shows an HTML comment as literal text, so they get no
        // marker at all ("rcdata").
        const kind = RCDATA_ELEMENTS.has(name) ? 'rcdata' : 'raw'
        const close = text.toLowerCase().indexOf(`</${name}`, i)
        const stop = close < 0 ? n : close
        while (i < stop) {
          if (text.startsWith('{{', i)) i = mustache(i, {kind})
          else i++
        }
      }
      continue
    }
    i++
  }

  return {contexts, elements}
}

/* ------------------------------------------------------------------------ */
/* Markers                                                                   */
/* ------------------------------------------------------------------------ */

const valid = (str) => cmsData.regex.validDataAbe(str)

/**
 * Names used by the editor for a tag.
 * index: '{{@index}}' for live items, '0' for the item template, null outside
 * an {{#each}}.
 */
function textMarker(key, index) {
  if (index == null) {
    const id = key.replace(/\./g, '-')
    return `data-abe-${valid(id)}="${id}"`
  }
  const id = key.replace('.', `${index}.`).replace(/\./g, '-')
  if (index === '0') {
    const value = key.replace('.', '[0].').replace(/\./g, '-')
    return `data-abe-${id}="${value}"`
  }
  return `data-abe-${valid(id)}="${id}"`
}

function attrMarker(key, attr, index) {
  if (index == null || key.indexOf('.') < 0) {
    const id = key.replace(/\./g, '-')
    return ` data-abe-attr-${id}="${attr}" data-abe-${id}="${valid(id)}"`
  }
  const dot = key.indexOf('.')
  const parent = key.slice(0, dot)
  const rest = key.slice(dot + 1).replace(/\./g, '-')
  const dashed = `${parent}${index}-${rest}`
  const dotted = `${parent}${index}.${rest}`
  const value = index === '0' ? `${parent}[0]-${rest}` : dashed
  return (
    ` data-abe-attr-${dashed}="${attr}" data-abe-${dashed}="${value}"` +
    ` data-abe-attr-${dotted}="${attr}" data-abe-${dotted}="${value}"`
  )
}

/* ------------------------------------------------------------------------ */
/* Preparation                                                               */
/* ------------------------------------------------------------------------ */

function applyEdits(text, edits) {
  // Stable sort: by position, then by recording order.
  edits.forEach((e, k) => (e.seq = k))
  edits.sort((a, b) => a.start - b.start || a.seq - b.seq)
  let out = ''
  let cursor = 0
  for (const e of edits) {
    if (e.start < cursor) continue // overlapping edit: keep the first one
    out += text.slice(cursor, e.start) + e.text
    cursor = e.end
  }
  return out + text.slice(cursor)
}

/**
 * Rewrite an abe tag that lives in an {{#each}}: add the dictionnary attribute
 * and turn key='items.label' into key='items{{@index}}-label', which is what
 * compileAbe expects.
 */
function rewriteEachTag(text, tag) {
  const each = tag.each
  const key = tag.hash.key || ''
  let raw = text.slice(tag.start, tag.end)
  const keyPair = tag.pairs.key
  if (keyPair && key.startsWith(each.path + '.')) {
    const newKey = `${each.path}{{@index}}-${key.slice(each.path.length + 1)}`
    const quote = newKey.indexOf("'") > -1 ? '"' : "'"
    raw =
      text.slice(tag.start, keyPair.start) +
      `key=${quote}${newKey}${quote}` +
      text.slice(keyPair.end, tag.end)
  }
  return raw.replace(/^\{\{(~?)abe\s/, `{{$1abe dictionnary='${each.path}' `)
}

/**
 * @param {String} template
 * @param {Object} json      page JSON (only abe_source keys are read)
 * @param {String} mode      'html' | 'editor' | 'item' (item template of an each)
 * @return {String|null}     prepared template, or null if it cannot be parsed
 */
export function prepareTemplate(template, json, mode = 'html') {
  let ast
  try {
    ast = Handlebars.parseWithoutProcessing(template)
  } catch {
    return null
  }

  const starts = lineStarts(template)
  const {tags, eaches} = collect(ast, template, starts)
  const editor = mode !== 'html'
  const {contexts, elements} = editor
    ? scan(template)
    : {contexts: new Map(), elements: []}
  const markerTypes = textMarkerTypes()
  const sourceKeys = new Set(
    json && json.abe_source ? Object.keys(json.abe_source) : [],
  )
  const edits = []

  for (const tag of tags) {
    const {type, key = '', visible} = tag.hash
    const ctx = contexts.get(tag.start) || {kind: 'text'}
    const remove = visible === 'false' || type === 'slug'
    const isData = type === 'data'

    if (remove) {
      edits.push({start: tag.start, end: tag.end, text: ''})
      continue
    }

    // Index used in marker names
    let index = null
    if (mode === 'item' && tag.each == null) index = '0'
    else if (tag.each) index = '{{@index}}'

    let replacement
    if (mode === 'item') {
      replacement = '' // the item template carries markers, not values
    } else if (isData) {
      replacement = ''
    } else if (tag.each && key.indexOf('.') > -1) {
      replacement = rewriteEachTag(template, tag)
    } else {
      replacement = template.slice(tag.start, tag.end)
    }

    if (
      editor &&
      (ctx.kind === 'text' || ctx.kind === 'raw') &&
      markerTypes.has(type)
    ) {
      const marker =
        mode === 'item' && key.indexOf('.') < 0
          ? textMarker(key, null)
          : textMarker(key, index)
      const [open, close] =
        ctx.kind === 'raw'
          ? [`/*<!--ABE ${marker} --->*/`, '/*<!--/ABE--->*/']
          : [`<!--ABE ${marker} --->`, '<!--/ABE--->']
      replacement = open + replacement + close
    } else if (editor && ctx.kind === 'attr' && !isData) {
      edits.push({
        start: ctx.insertAt,
        end: ctx.insertAt,
        text: attrMarker(key, ctx.attr, index),
      })
    }

    edits.push({start: tag.start, end: tag.end, text: replacement})
  }

  if (editor && mode !== 'item') {
    // data-abe-block on every element of an each item (nearest each wins)
    const innermost = (offset) => {
      let found = null
      for (const each of eaches) {
        if (offset > each.openEnd && offset < each.closeStart) {
          if (!found || each.openEnd > found.openEnd) found = each
        }
      }
      return found
    }
    for (const at of elements) {
      const each = innermost(at)
      if (each && !sourceKeys.has(each.path)) {
        edits.push({
          start: at,
          end: at,
          text: ` data-abe-block="${each.path}{{@index}}"`,
        })
      }
    }

    // Item template after each {{#each}}
    for (const each of eaches) {
      let comment
      if (sourceKeys.has(each.path)) {
        comment = encodeAbeTagAsComment(template.slice(each.start, each.end))
      } else {
        comment = escape(
          renderItemTemplate(
            template.slice(each.openEnd, each.closeStart),
            json,
            each.path,
          ),
        )
      }
      edits.push({
        start: each.end,
        end: each.end,
        text: `<!-- [[${each.path}]] ${comment} -->`,
      })
    }
  }

  return applyEdits(template, edits)
}

/**
 * HTML of one empty item of an each, with its editor markers, as the editor
 * front end expects in the `<!-- [[key]] ... -->` comment.
 */
function renderItemTemplate(body, json, path) {
  const prepared = prepareTemplate(body, json, 'item')
  if (prepared == null) return ''
  try {
    const voidData = {[path]: [{}]}
    return Handlebars.compile(`{{#each [${path}]}}${prepared}{{/each}}`)(
      voidData,
      {
        data: {intl: config.intlData, config},
      },
    )
  } catch {
    return ''
  }
}

/* ------------------------------------------------------------------------ */
/* Compiled template cache                                                   */
/* ------------------------------------------------------------------------ */

const CACHE_SIZE = 200
const cache = new Map()

/**
 * Prepared and compiled template, cached by template text, mode and the keys
 * of abe_source (the only part of the JSON that changes the preparation).
 * Returns null if the template cannot be parsed.
 */
export function getCompiled(template, json, onlyHTML, wrap = (t) => t) {
  const sourceKeys =
    json && json.abe_source ? Object.keys(json.abe_source).sort().join(',') : ''
  const cacheKey = `${onlyHTML ? 'html' : 'editor'}\u0000${sourceKeys}\u0000${template}`
  let entry = cache.get(cacheKey)
  if (entry) {
    cache.delete(cacheKey)
    cache.set(cacheKey, entry)
    return entry
  }

  let prepared = prepareTemplate(template, json, onlyHTML ? 'html' : 'editor')
  if (prepared == null) return null
  if (onlyHTML) prepared = prepared.replace(/\{\{\{\{\/?raw\}\}\}\}/g, '')
  prepared = wrap(prepared)

  entry = {template: prepared, compiled: Handlebars.compile(prepared)}
  cache.set(cacheKey, entry)
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value)
  return entry
}

export function clearCache() {
  cache.clear()
}

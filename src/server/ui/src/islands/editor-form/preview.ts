import {csrfToken} from '@/lib/api'
import type {Post} from './types'

// The preview of the post, in the #page-template iframe. The server marks
// what each field prints (src/cli/cms/templates/astPrepare.js):
// - an element attribute: data-abe-attr-<id>="href" data-abe-<id>="<id>"
// - text: <!--ABE data-abe-<id>="<id>" --->value<!--/ABE--->
// where <id> is the field's key with dashes for dots. The form writes the
// new value there as the user types, as the classic form did.

function frame(): HTMLIFrameElement | null {
  const element = document.getElementById('page-template')
  return element instanceof HTMLIFrameElement ? element : null
}

export function markerId(key: string): string {
  return key.replace(/\./g, '-').replace(/\[([0-9]*)\]/g, '$1')
}

type Target =
  | {kind: 'element'; element: Element; attribute: string | null}
  | {kind: 'text'; start: Comment; end: Comment | null}

function targets(key: string): Target[] {
  const doc = frame()?.contentDocument
  if (!doc) return []
  const id = markerId(key)
  const found: Target[] = []

  let elements: Element[] = []
  try {
    elements = [...doc.querySelectorAll(`[data-abe-${CSS.escape(id)}]`)]
  } catch {
    elements = []
  }
  for (const element of elements) {
    found.push({
      kind: 'element',
      element,
      attribute: element.getAttribute(`data-abe-attr-${id}`),
    })
  }

  const walker = doc.createTreeWalker(doc, NodeFilter.SHOW_COMMENT)
  const mark = `data-abe-${id}="`
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const comment = node as Comment
    if (!comment.data.startsWith('ABE ') || !comment.data.includes(mark)) {
      continue
    }
    let end: Node | null = comment.nextSibling
    while (end && !(end.nodeType === Node.COMMENT_NODE && isEnd(end))) {
      end = end.nextSibling
    }
    found.push({kind: 'text', start: comment, end: end as Comment | null})
  }
  return found
}

function isEnd(node: Node) {
  return (node as Comment).data.startsWith('/ABE')
}

/**
 * Writes the value of a field in the preview. Rich text is HTML; other
 * values are text. Returns false when the preview has no place for it (a
 * new list item, a value in a <style>): it must be rendered again.
 */
export function writePreview(
  key: string,
  value: string,
  html: boolean,
): boolean {
  const found = targets(key)
  for (const target of found) {
    if (target.kind === 'element') {
      if (target.attribute) {
        target.element.setAttribute(target.attribute, value)
      } else if (html) {
        target.element.innerHTML = value
      } else {
        target.element.textContent = value
      }
      continue
    }
    const {start, end} = target
    const parent = start.parentNode
    if (!parent || !end) continue
    while (start.nextSibling && start.nextSibling !== end) {
      parent.removeChild(start.nextSibling)
    }
    const doc = start.ownerDocument
    if (html) {
      const template = doc.createElement('template')
      template.innerHTML = value
      parent.insertBefore(template.content, end)
    } else {
      parent.insertBefore(doc.createTextNode(value), end)
    }
  }
  return found.length > 0
}

function elementsOf(target: Target): Element[] {
  if (target.kind === 'element') return [target.element]
  return target.start.parentElement ? [target.start.parentElement] : []
}

// Outlines what the field prints, and scrolls the preview to it
export function highlight(key: string, on: boolean) {
  const elements = targets(key).flatMap(elementsOf)
  elements.forEach((element) => element.classList.toggle('select-border', on))
  // scrolls the preview only: scrollIntoView would scroll the page too
  const view = elements[0]?.ownerDocument.defaultView
  if (on && view) {
    const box = elements[0].getBoundingClientRect()
    view.scrollTo({
      top: view.scrollY + box.top + box.height / 2 - view.innerHeight / 2,
      behavior: 'smooth',
    })
  }
}

/**
 * Renders the preview again on the server, with the post as the form has
 * it: for fields whose value changes more than their own text (reload).
 */
export async function reloadPreview(post: Post) {
  const current = frame()
  const url = current?.getAttribute('data-iframe-src')
  if (!current || !url) return
  const parent = current.parentElement
  parent?.classList.add('reloading')
  let html: string
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken(),
      },
      body: JSON.stringify({json: post}),
      credentials: 'same-origin',
    })
    if (!response.ok) throw new Error(`${response.status}`)
    html = await response.text()
  } catch (error) {
    parent?.classList.remove('reloading')
    throw error
  }
  const scroll = current.contentWindow?.scrollY ?? 0
  const next = document.createElement('iframe')
  for (const {name, value} of [...current.attributes]) {
    if (name !== 'src' && name !== 'srcdoc') next.setAttribute(name, value)
  }
  next.srcdoc = html.replace(/<\/head>/, '<base href="/" /></head>')
  next.addEventListener(
    'load',
    () => {
      next.contentWindow?.scrollTo(0, scroll)
      parent?.classList.remove('reloading')
    },
    {once: true},
  )
  current.replaceWith(next)
}

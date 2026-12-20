// What the rich text editor needs besides the editor itself: the tools a
// field's toolbar attribute asks for, and whether the visual editor would
// lose part of a text's markup

// The tools of the classic form's toolbar, by the names templates give in
// toolbar="bold,italic,..." ("*" or nothing: all of them)
export const TOOLS = [
  'format',
  'font',
  'size',
  'bold',
  'italic',
  'underline',
  'strikethrough',
  'forecolor',
  'highlight',
  'align',
  'subscript',
  'superscript',
  'list',
  'indent',
  'insertLink',
  'media',
  'removeFormat',
  'code',
] as const

export type Tool = (typeof TOOLS)[number]

export function toolsOf(toolbar: string | null): Set<Tool> {
  if (toolbar == null || toolbar.trim() === '' || toolbar.trim() === '*') {
    return new Set(TOOLS)
  }
  const asked = new Set(toolbar.split(',').map((name) => name.trim()))
  return new Set(TOOLS.filter((tool) => asked.has(tool)))
}

// tags the editor writes in another form
const SAME: Record<string, string> = {
  b: 'strong',
  em: 'i',
  s: 'strike',
  del: 'strike',
}

const TAG = /<([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g
const ATTRIBUTE = /([^\s=/"']+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/g

// What a piece of HTML is made of: its tags, the attributes of each tag and
// the style properties of each tag, as "span", "a[href]", "span{color}"
export function markupOf(html: string): Set<string> {
  const found = new Set<string>()
  for (const [, rawTag, rest] of html.matchAll(TAG)) {
    const tag = SAME[rawTag.toLowerCase()] ?? rawTag.toLowerCase()
    found.add(tag)
    for (const [, rawName, rawValue] of rest.matchAll(ATTRIBUTE)) {
      const name = rawName.toLowerCase()
      if (name === 'style' && rawValue) {
        const style = rawValue.replace(/^["']|["']$/g, '')
        for (const declaration of style.split(';')) {
          const property = declaration.split(':')[0].trim().toLowerCase()
          if (property) found.add(`${tag}{${property}}`)
        }
      } else {
        found.add(`${tag}[${name}]`)
      }
    }
  }
  return found
}

// The markup of the original text the editor's output does not have: the
// visual editor would drop it on the first change
export function lostMarkup(original: string, output: string): string[] {
  const kept = markupOf(output)
  return [...markupOf(original)].filter((entry) => !kept.has(entry))
}

// The editor's HTML for an empty text is an empty paragraph
export function cleanHtml(html: string): string {
  return /^<p>(\s|<br\s*\/?>)*<\/p>$/.test(html) ? '' : html
}

export const FONTS = [
  'Arial',
  'Arial Black',
  'Georgia',
  'Helvetica',
  'Times New Roman',
  'Verdana',
  'serif',
  'monospace',
]

export const SIZES = [
  '8px',
  '10px',
  '12px',
  '14px',
  '16px',
  '18px',
  '20px',
  '24px',
  '28px',
  '36px',
  '48px',
  '72px',
]

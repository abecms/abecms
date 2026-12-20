// A "code" field for the post editor, edited with CodeMirror:
//   {{abe type="code" key="snippet" mode="css" desc="Custom CSS"}}
// mode: html (default), css or javascript; the MIME types of the older
// plugin (text/html, text/css, text/javascript) work too.
//
// Bundled into ../public/code-field.js by `npm run build:examples` (run by
// `npm run dev`); the back office imports that module and calls
// mount(element, context) (docs/plugins.md).
import {basicSetup, EditorView} from 'codemirror'
import {EditorState} from '@codemirror/state'
import {html} from '@codemirror/lang-html'
import {css} from '@codemirror/lang-css'
import {javascript} from '@codemirror/lang-javascript'

function language(mode) {
  const name = String(mode || 'html')
    .toLowerCase()
    .replace(/^text\//, '')
  if (name === 'css') return css()
  if (name === 'javascript' || name === 'js') return javascript()
  return html()
}

const theme = EditorView.theme({
  '&': {
    border: '1px solid var(--input)',
    borderRadius: 'var(--radius)',
    backgroundColor: 'var(--background)',
    fontSize: '13px',
  },
  '&.cm-focused': {
    outline: 'none',
    borderColor: 'var(--ring)',
    boxShadow: '0 0 0 3px color-mix(in oklab, var(--ring) 50%, transparent)',
  },
  '.cm-scroller': {minHeight: '8rem', maxHeight: '24rem'},
  '.cm-gutters': {borderRadius: 'var(--radius) 0 0 var(--radius)'},
})

export function mount(
  element,
  {value, id, describedBy, field, onChange, onFocus, onBlur},
) {
  const view = new EditorView({
    parent: element,
    state: EditorState.create({
      doc: value,
      extensions: [
        basicSetup,
        language(field.params.mode),
        theme,
        EditorView.lineWrapping,
        EditorState.readOnly.of(field.readOnly),
        EditorView.editable.of(!field.readOnly),
        EditorView.contentAttributes.of({
          id,
          'aria-label': field.label,
          ...(describedBy ? {'aria-describedby': describedBy} : {}),
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) onChange(update.state.doc.toString())
          if (update.focusChanged) (update.view.hasFocus ? onFocus : onBlur)()
        }),
      ],
    }),
  })

  return {
    // the form changed the value (a list item moved, for instance)
    update(next) {
      const current = view.state.doc.toString()
      if (next !== current)
        view.dispatch({changes: {from: 0, to: current.length, insert: next}})
    },
    destroy() {
      view.destroy()
    },
  }
}

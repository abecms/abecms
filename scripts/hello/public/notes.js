// The Notes page. The back office imports this module and calls
// mount(element, abe): element is the page's box, abe gives the props the
// route passed, the user, api() for requests and toast() for messages.
// Plain DOM here; any library would do, bundled into this folder.

function noteItem(note) {
  const item = document.createElement('li')
  item.className = 'abe-card'
  item.textContent = note.text
  const meta = document.createElement('small')
  meta.textContent = `${note.author}, ${new Date(note.date).toLocaleString()}`
  item.append(meta)
  return item
}

export function mount(element, abe) {
  const root = document.createElement('div')
  root.className = 'hello-notes'

  const form = document.createElement('form')
  const input = document.createElement('input')
  input.className = 'abe-input'
  input.name = 'text'
  input.maxLength = 500
  input.placeholder = `A note from ${abe.user?.name ?? 'you'}`
  input.setAttribute('aria-label', 'Note')
  const button = document.createElement('button')
  button.className = 'abe-button'
  button.type = 'submit'
  button.textContent = 'Add'
  form.append(input, button)

  const list = document.createElement('ul')
  const render = (notes) => {
    list.replaceChildren(...notes.map(noteItem))
    if (notes.length === 0) list.textContent = 'No note yet.'
  }
  render(abe.props.notes)

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    button.disabled = true
    try {
      const result = await abe.api('/abe/plugin/hello/notes', {
        method: 'POST',
        body: {text: input.value},
      })
      render(result.notes)
      input.value = ''
      abe.toast.success('Note added')
    } catch (error) {
      abe.toast.error(error.message)
    } finally {
      button.disabled = false
    }
  })

  root.append(form, list)
  element.append(root)
}

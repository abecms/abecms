// The references page (/abe/reference): picks a JSON file of the reference
// folder, edits it in a textarea and saves it when the textarea loses the
// focus. A new file is saved when its textarea first loses the focus.

import Nanoajax from '../utils/ajax.js'
import qs from 'qs'

const VALID_NAME = /^[A-Za-z0-9-.]+(?:-[A-Za-z0-9-.]+)*$/

export default class EditorReferences {
  constructor() {
    this.scope = document.querySelector('[data-references]')
    if (this.scope == null) return
    this._ajax = Nanoajax.ajax
    this.list = this.scope.querySelector('[data-reference-list]')
    this.addForm = this.scope.querySelector('[data-reference-add]')
    this.nameInput = this.scope.querySelector('[data-reference-name]')
    this.nameError = this.scope.querySelector('[data-reference-name-error]')
    this.fileName = this.scope.querySelector('[data-reference-file]')
    this.saved = this.scope.querySelector('[data-reference-saved]')
    this.textArea = this.scope.querySelector('[data-reference-json]')
    this.jsonError = this.scope.querySelector('[data-reference-json-error]')
    this.selected = null

    this.list.addEventListener('click', (e) => {
      var file = e.target.closest('[data-ref-json]')
      if (file != null) this.select(file)
    })
    this.textArea.addEventListener('blur', () => this.save())
    this.nameInput.addEventListener('input', () => {
      this.nameError.textContent = this.nameProblem(this.nameInput.value, false)
    })
    this.addForm.addEventListener('submit', (e) => {
      e.preventDefault()
      this.add()
    })
  }

  files() {
    return Array.from(this.list.querySelectorAll('[data-ref-json]'))
  }

  nameProblem(name, complete = true) {
    if (name.trim() === '') return complete ? 'The file name is empty' : ''
    if (!VALID_NAME.test(name))
      return 'Use letters, digits, dots and dashes only'
    if (complete && !name.endsWith('.json')) return 'The name must end in .json'
    if (this.files().some((file) => file.dataset.href === name))
      return 'This file already exists'
    return ''
  }

  select(file) {
    this.files().forEach((other) => other.removeAttribute('aria-current'))
    file.setAttribute('aria-current', 'true')
    this.selected = file
    this.fileName.textContent = file.dataset.href
    this.textArea.disabled = false
    this.textArea.value = JSON.stringify(
      JSON.parse(file.dataset.refJson),
      null,
      '\t',
    )
    this.showError('')
  }

  add() {
    var name = this.nameInput.value
    var problem = this.nameProblem(name)
    this.nameError.textContent = problem
    if (problem !== '') return
    var item = document.createElement('li')
    var file = document.createElement('button')
    file.type = 'button'
    file.className = 'abe-reference'
    file.dataset.href = name
    file.dataset.refJson = '[]'
    file.textContent = name
    item.appendChild(file)
    this.list.appendChild(item)
    this.nameInput.value = ''
    this.select(file)
    this.textArea.focus()
  }

  showError(message) {
    this.jsonError.textContent = message
    if (message === '') this.textArea.removeAttribute('aria-invalid')
    else this.textArea.setAttribute('aria-invalid', 'true')
  }

  save() {
    if (this.selected == null) return
    try {
      JSON.parse(this.textArea.value)
    } catch (e) {
      this.showError(String(e))
      return
    }
    this.showError('')
    this.selected.dataset.refJson = this.textArea.value
    this._ajax(
      {
        url: '/abe/reference/',
        body: qs.stringify({
          json: this.textArea.value,
          url: this.selected.dataset.href,
        }),
        method: 'post',
      },
      (code) => {
        if (code !== 200) {
          this.showError('The file could not be saved')
          return
        }
        this.saved.classList.remove('hidden')
        setTimeout(() => this.saved.classList.add('hidden'), 1500)
      },
    )
  }
}

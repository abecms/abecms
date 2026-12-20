// The themes page (/abe/themes): downloads a theme from the address of its
// zip file, deletes the current one, and lists the themes of the repository
// set in config.themes.repository.url.

import Nanoajax from '../utils/ajax.js'
import qs from 'qs'

export default class EditorThemes {
  constructor() {
    this.scope = document.querySelector('[data-themes]')
    if (this.scope == null) return
    this._ajax = Nanoajax.ajax
    this.current = this.scope.querySelector('[data-current-theme]')
    this.form = this.scope.querySelector('[data-download-theme]')
    this.input = this.scope.querySelector('[data-theme-url]')
    this.submit = this.scope.querySelector('[data-theme-submit]')
    this.error = this.scope.querySelector('[data-theme-error]')

    this.form.addEventListener('submit', (e) => {
      e.preventDefault()
      if (!this.submit.hasAttribute('data-busy')) this.download()
    })
    this.scope
      .querySelector('[data-delete-theme]')
      .addEventListener('click', () => this.remove())

    var gallery = this.scope.querySelector('[data-theme-gallery]')
    if (gallery != null) this.gallery(gallery, this.scope.dataset.repository)
  }

  showError(message) {
    this.error.textContent = message
    this.error.classList.toggle('hidden', message === '')
  }

  download() {
    this.showError('')
    this.submit.setAttribute('data-busy', '')
    this._ajax(
      {
        url: '/abe/themes/',
        body: qs.stringify({zipUrl: this.input.value}),
        method: 'post',
      },
      (code, responseText) => {
        this.submit.removeAttribute('data-busy')
        var res = {}
        try {
          res = JSON.parse(responseText)
        } catch {
          res = {}
        }
        if (res.success != null) this.show(res.theme || {})
        else this.showError('The theme could not be downloaded')
      },
    )
  }

  remove() {
    this._ajax(
      {
        url: '/abe/themes/',
        body: qs.stringify({delete: 1}),
        method: 'post',
      },
      () => this.current.classList.add('hidden'),
    )
  }

  show(theme) {
    this.current.querySelector('[data-theme-thumb]').src = theme.thumb || ''
    this.current.querySelector('[data-theme-name]').textContent =
      theme.name || ''
    var author = this.current.querySelector('[data-theme-author]')
    author.textContent = theme.author || ''
    author.href = theme.author_website || ''
    this.current.classList.remove('hidden')
  }

  // the repository is an AbeCMS site: its REST API lists its posts about
  // themes. What it returns is written as text and attributes, never HTML.
  gallery(element, repository) {
    var url =
      repository.replace(/\/$/, '') +
      '/abe/rest/posts?start=0&length=50&search%5Bvalue%5D=theme'
    fetch(url)
      .then((response) => response.json())
      .then((data) => {
        ;(data.data || []).forEach((item) => {
          var post = item.publish || {}
          var card = document.createElement('div')
          card.className = 'abe-card flex flex-col gap-3 p-4'
          if (post.thumbnail) {
            var image = document.createElement('img')
            image.src = post.thumbnail
            image.alt = ''
            image.className = 'w-full rounded-md border'
            card.appendChild(image)
          }
          var title = document.createElement('div')
          title.className = 'font-medium'
          title.textContent = post.title || ''
          card.appendChild(title)
          var links = document.createElement('div')
          links.className = 'flex gap-4'
          ;[
            {label: 'Live demo', href: post.demo},
            {label: 'Install', href: post.download},
          ].forEach((target) => {
            var href = target.href
            if (!/^https?:\/\//i.test(href || '')) return
            var link = document.createElement('a')
            link.href = href
            link.target = '_blank'
            link.rel = 'noopener'
            link.className = 'text-primary underline-offset-4 hover:underline'
            link.textContent = target.label
            links.appendChild(link)
          })
          card.appendChild(links)
          element.appendChild(card)
        })
      })
      .catch(() => {
        element.textContent = 'The themes of the repository could not be read.'
        element.className = 'text-muted-foreground'
      })
  }
}

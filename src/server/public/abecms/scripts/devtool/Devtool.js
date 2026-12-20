// The editor's ruler, between the form and the preview: dragging it sets the
// width of the form, kept in the editorWidth cookie (read back by get-main).
// While it moves, <body> gets "resizing", which shows the preview's size.

export class Devtool {
  constructor() {
    this.form = document.querySelector('.abeform-wrapper.form-wrapper')
    this.ruler = document.querySelector('.iframe-wrapper .ruler')
    this.size = document.querySelector('.browser-size')
    if (this.form == null || this.ruler == null) return
    this.initDevtool()
    this.updateBrowserSize()
  }

  setCookie(name, value, days) {
    var expires = new Date(Date.now() + days * 24 * 60 * 60 * 1000)
    document.cookie = `${name}=${value}; expires=${expires.toUTCString()}; path=/`
  }

  setWidth(width) {
    this.form.style.width = width
    this.form.setAttribute('data-width', width)
    this.updateBrowserSize()
  }

  initDevtool() {
    var body = document.body
    this.ruler.addEventListener('mousedown', (e) => {
      e.preventDefault()
      body.classList.add('resizing')
      var width = null
      var move = (event) => {
        width = (event.clientX / window.innerWidth) * 100 + '%'
        this.setWidth(width)
      }
      var stop = () => {
        document.removeEventListener('mousemove', move)
        document.removeEventListener('mouseup', stop)
        document.removeEventListener('mouseleave', stop)
        body.classList.remove('resizing')
        if (width != null) this.setCookie('editorWidth', width, 365)
      }
      document.addEventListener('mousemove', move)
      document.addEventListener('mouseup', stop)
      document.addEventListener('mouseleave', stop)
    })

    var timer = null
    window.addEventListener('resize', () => {
      this.updateBrowserSize()
      body.classList.add('resizing')
      clearTimeout(timer)
      timer = setTimeout(() => body.classList.remove('resizing'), 1000)
    })
  }

  updateBrowserSize() {
    var iframe = document.querySelector('.iframe-wrapper iframe')
    if (iframe == null || this.size == null) return
    this.size.textContent = `${iframe.offsetWidth}px x ${iframe.offsetHeight}px`
  }
}

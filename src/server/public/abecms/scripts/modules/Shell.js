// The frame of the back office pages (views/partials/sidebar.html and
// header.html): the button that narrows the menu, or opens it over the page
// on a narrow screen, and the account menu, closed by a click elsewhere.

const WIDE = '(min-width: 64rem)'

export default function shell() {
  var sidebar = document.querySelector('#sidebar')
  if (sidebar != null) {
    var backdrop = document.querySelector('[data-sidebar-backdrop]')
    var close = () => sidebar.removeAttribute('data-open')
    document.querySelectorAll('[data-sidebar-toggle]').forEach((button) => {
      button.addEventListener('click', () => {
        if (window.matchMedia(WIDE).matches) {
          sidebar.toggleAttribute('data-collapsed')
        } else {
          sidebar.toggleAttribute('data-open')
        }
      })
    })
    if (backdrop != null) backdrop.addEventListener('click', close)
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close()
    })
  }

  document.querySelectorAll('[data-user-menu]').forEach((menu) => {
    document.addEventListener('click', (e) => {
      if (!menu.contains(e.target)) menu.removeAttribute('open')
    })
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') menu.removeAttribute('open')
    })
  })
}

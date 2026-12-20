// Puts the post's page in the editor's preview: a new #page-template
// iframe, whose srcdoc is the page, replaces the current one. The editor
// form island refreshes the preview itself as the post changes.
export function injectPreview(html) {
  var currentIframe = document.querySelector('#page-template')
  var sibling = currentIframe.nextElementSibling
  var parent = sibling.parentNode
  var iframe = document.createElement('iframe')
  parent.classList.add('reloading')

  iframe.id = 'page-template'
  iframe.className = currentIframe.className
  iframe.srcdoc = html.replace(/<\/head>/, '<base href="/" /></head>')
  iframe.sandbox =
    'allow-presentation allow-modals allow-pointer-lock allow-same-origin allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-top-navigation'
  iframe.setAttribute(
    'data-iframe-src',
    currentIframe.getAttribute('data-iframe-src'),
  )

  iframe.onload = function () {
    setTimeout(function () {
      parent.classList.remove('reloading')
    }, 250)
  }

  currentIframe.remove()
  parent.insertBefore(iframe, sibling)
}

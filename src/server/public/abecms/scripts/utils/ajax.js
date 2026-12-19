/*global document, window */
// Back office requests: nanoajax's API, plus the CSRF token on requests to
// this server. It replaces a patch of XMLHttpRequest.prototype that added the
// token to every request of the page, third-party scripts included.
import nanoajax from 'nanoajax'

export function csrfToken() {
  // pages without the token (the preview iframe) send no back office request
  var input = document.querySelector('#globalCsrfToken')
  return input != null ? input.value : null
}

function sameOrigin(url) {
  try {
    return new URL(url, window.location.href).origin === window.location.origin
  } catch (e) {
    return false
  }
}

/**
 * nanoajax.ajax(options, callback), with an X-CSRF-Token header added for
 * this server.
 * @param {Object}   options  nanoajax options: url, method, body, headers...
 * @param {Function} callback (code, responseText, request)
 */
export function ajax(options, callback) {
  var token = csrfToken()
  if (token != null && sameOrigin(options.url)) {
    options = Object.assign({}, options, {
      headers: Object.assign({}, options.headers, {'X-CSRF-Token': token}),
    })
  }
  return nanoajax.ajax(options, callback)
}

export default {ajax}

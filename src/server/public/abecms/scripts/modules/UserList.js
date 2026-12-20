/*global document */

// The roles page (/abe/list-url): saves which routes each role may use. The
// members list itself is the "members" island (src/server/ui).

import Nanoajax from '../utils/ajax.js'
import qs from 'qs'

var usersList = {
  init: function () {
    if (document.querySelectorAll('#filtered-list-url').length === 0) return
    this._ajax = Nanoajax.ajax
    this._formUserRole = document.querySelector('[data-user-role]')
    if (this._formUserRole != null) {
      this._formUserRole.addEventListener(
        'submit',
        this._formUserRoleSubmit.bind(this),
      )
    }
  },
  _formUserRoleSubmit: function (e) {
    e.preventDefault()

    var inputs = this._formUserRole.querySelectorAll('input[type=checkbox]')
    var data = {}
    Array.prototype.forEach.call(inputs, (input) => {
      if (!input.disabled) {
        var name = input.getAttribute('name')
        if (data[name] == null) {
          data[name] = []
        }
        if (input.checked) {
          data[name].push(input.getAttribute('value'))
        }
      }
    })

    var status = this._formUserRole.querySelector('[data-save-status]')
    this._ajax(
      {
        url: '/abe/list-url/save',
        body: qs.stringify(data),
        method: 'post',
      },
      (code) => {
        if (status != null)
          status.textContent = code === 200 ? 'Saved' : 'Not saved'
      },
    )
  },
}

export default usersList

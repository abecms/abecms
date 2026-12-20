/*global document */

// Added to every back office page by the login middleware: it saves the
// roles page (/abe/list-url). The post editor's workflow buttons, which this
// script also locked and unlocked, are now the editor-form island's.

import usersList from './modules/UserList.js'

document.addEventListener('DOMContentLoaded', function () {
  usersList.init()
})

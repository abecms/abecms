/*global document */

// Added to every back office page by the login middleware: the roles page
// (/abe/list-url) and the user's profile. The post editor's workflow
// buttons, which this script also locked and unlocked, are now the
// editor-form island's.

import usersList from './modules/UserList.js'
import usersProfile from './modules/UserProfile.js'

document.addEventListener('DOMContentLoaded', function () {
  usersList.init()
  usersProfile.init()
})

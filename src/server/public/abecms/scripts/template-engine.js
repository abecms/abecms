import {Devtool} from './devtool/Devtool.js'
import shell from './modules/Shell.js'

import {injectPreview} from './modules/EditorReload.js'
import EditorReferences from './modules/EditorReferences.js'
import TaskRepublish from './modules/TaskRepublish.js'
import EditorThemes from './modules/EditorThemes.js'

// Loaded by every back office page: it runs the frame (menu and account
// menu), fills the editor's preview on load, and runs the manager,
// references, themes and republish screens. The editor's form is the
// editor-form island
class Engine {
  constructor() {
    this._dev = new Devtool()
    this.reference = new EditorReferences()
    this.republish = new TaskRepublish()
    this.themes = new EditorThemes()
  }

  inject() {
    var findComments = function (el) {
      var arr = []
      for (var i = 0; i < el.childNodes.length; i++) {
        var node = el.childNodes[i]
        if (node.nodeType === 8) {
          arr.push(node)
        } else {
          arr.push.apply(arr, findComments(node))
        }
      }
      return arr
    }

    var commentNodes = findComments(document)

    Array.prototype.forEach.call(commentNodes, (comment) => {
      if (comment.nodeValue.indexOf('[pageHTML]') > -1) {
        var base = comment.data
        if (typeof base !== 'undefined' && base !== null) {
          base = base.replace(/\[pageHTML\]/g, '')
          base = base.replace(/<ABE!--/g, '<!--').replace(/--ABE>/g, '-->')
          base = base.replace(
            /<\/body>/g,
            '<script src="/abecms/libs/clickEditor.js"></script></body>',
          )
          injectPreview(base)
        }
      }
    })
  }
}

var engine = new Engine()

document.addEventListener('DOMContentLoaded', function () {
  shell()
  if (document.querySelector('#page-template')) engine.inject()
})

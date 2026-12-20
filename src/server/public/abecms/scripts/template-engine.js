/*global document, window, Event */

import {Devtool} from './devtool/Devtool.js'
import shell from './modules/Shell.js'

import EditorJson from './modules/EditorJson.js'
import EditorManager from './modules/EditorManager.js'
import EditorReload from './modules/EditorReload.js'
import EditorReferences from './modules/EditorReferences.js'
import TaskRepublish from './modules/TaskRepublish.js'
import EditorThemes from './modules/EditorThemes.js'

var htmlTag = document.querySelector('html')
window.CONFIG = JSON.parse(htmlTag.getAttribute('data-config'))
// window.json = JSON.parse(unescape(htmlTag.getAttribute('data-json').replace(/&quot;/g, '\"')))
var j = htmlTag.getAttribute('data-json')
if (j != null) {
  j = j.replace(/&quot;/g, '"')
  j = unescape(j)
  j = j.replace(/\%27/g, "'")
  window.json = JSON.parse(j)
} else {
  window.json = {}
}
var l = htmlTag.getAttribute('data-locales')
if (l != null) {
  window.Locales = JSON.parse(l)
} else {
  window.Locales = {}
}
var s = htmlTag.getAttribute('data-slugs')
if (s != null) {
  window.slugs = JSON.parse(s)
} else {
  window.slugs = {}
}

// Loaded by every back office page: it runs the frame (menu and account
// menu), fills the editor's preview on load, and runs the manager,
// references, themes and republish screens. The editor's form is the
// editor-form island
class Engine {
  constructor() {
    this._manager = new EditorManager()
    this._dev = new Devtool()
    this.reference = new EditorReferences()
    this.republish = new TaskRepublish()
    this.themes = new EditorThemes()

    this.json = EditorJson.instance

    var abeReady = new Event('abeReady')
    document.dispatchEvent(abeReady)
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
          EditorReload.instance.inject(base)
        }
      }
    })
  }
}

var engine = new Engine()
window.abe = {
  json: engine.json,
  manager: engine._manager,
  editorReload: EditorReload,
}

document.addEventListener('DOMContentLoaded', function () {
  shell()
  if (document.querySelector('#page-template')) engine.inject()
})

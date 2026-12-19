import sourceAttr from './sourceAttr.js'

export default function sourceOption(val, params) {
  var attr = sourceAttr(val, params)
  return `<option value='${attr.hiddenVal}' data-value='${attr.hiddenVal}' ${attr.selected}>${attr.val}</option>`
}

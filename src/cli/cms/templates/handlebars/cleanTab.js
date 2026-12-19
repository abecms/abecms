import {coreUtils} from '../../../index.js'

export default function cleanTab(obj) {
  obj = coreUtils.text.replaceUnwantedChar(obj.replace(/ |&/g, '_'), {
    '\\(': '',
    '\\)': '',
    '\\[': '',
    '\\]': '',
  })

  return obj
}

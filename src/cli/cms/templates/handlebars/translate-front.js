/* global window */
// Browser-side translation: reads the locales the editor page exposes on window.
export default function translate(lang, str) {
  var trad = window.Locales || {}
  if (
    typeof trad[lang] !== 'undefined' &&
    trad[lang] !== null &&
    typeof trad[lang][str] !== 'undefined' &&
    trad[lang][str] !== null
  ) {
    return trad[lang][str]
  }
  return str
}

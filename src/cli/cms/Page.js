import {abeEngine, cmsTemplates, config, abeExtend} from '../index.js'

/**
 * Page class
 * manage HTML generation for page template
 */
export default class Page {
  /**
   * Create new page object
   * @param  {Object} params req.params from express route
   * @param  {Object} i18n translation
   * @param  {Function} callback
   * @param  {Boolean} onlyHTML default = true, if false HTML content will be prepared for edition (contains abe attributes)
   * @return {String} HTML page as string
   */
  constructor(template, json, onlyHTML = true) {
    json = abeExtend.hooks.instance.trigger('beforePageJson', json)

    abeEngine.instance.content = json

    this._onlyHTML = onlyHTML

    // One Handlebars parse, one pass of edits, compiled template cached
    // (see templates/astPrepare.js).
    const entry = cmsTemplates.astPrepare.getCompiled(
      template,
      json,
      this._onlyHTML,
      (text) => cmsTemplates.insertDebugtoolUtilities(text, this._onlyHTML),
    )
    this.template = entry.template
    this.html = entry.compiled(json, {
      data: {intl: config.intlData, config: config},
    })

    this._afterCompile(json)
  }

  _afterCompile(json) {
    if (this._onlyHTML) {
      this.html = abeExtend.hooks.instance.trigger(
        'afterPageSaveCompile',
        this.html,
        json,
      )
    } else {
      this.html = abeExtend.hooks.instance.trigger(
        'afterPageEditorCompile',
        this.html,
        json,
      )
    }
  }
}

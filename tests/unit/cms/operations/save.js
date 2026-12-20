import chai from 'chai'
import sinonChai from 'sinon-chai'
var expect = chai.expect
chai.use(sinonChai)
import sinon from 'sinon'
import path from 'path'
import fse from 'fs-extra'
import {config} from '../../../../src/cli/index.js'
config.set({root: path.join(process.cwd(), 'tests', 'unit', 'fixtures')})

import {abeExtend} from '../../../../src/cli/index.js'
import {cmsData} from '../../../../src/cli/index.js'
import {Manager} from '../../../../src/cli/index.js'
import {coreUtils} from '../../../../src/cli/index.js'
import {cmsOperations} from '../../../../src/cli/index.js'
import {cmsTemplates} from '../../../../src/cli/index.js'
import {Page} from '../../../../src/cli/index.js'
describe('cmsOperations', function () {
  before(async () => {
    await Manager.instance.init()
    Manager.instance._whereKeys = ['title', 'priority', 'abe_meta', 'articles']
    await Manager.instance.updateList()
  })

  /**
   * cmsOperations.save.saveJson
   *
   */
  it('cmsOperations.save.saveJson()', async () => {
    sinon.stub(fse, 'writeJsonSync').callsFake(() => {
      return null
    })
    // sinon.stub(xss, 'exist').callsFake( () => { return null; });

    var res = await cmsOperations.save.saveJson('test.json', {})
    chai.expect(res).to.be.equal(true)

    sinon.restore()
  })

  it('keeps the tags the rich text editor writes', async () => {
    let saved = null
    sinon.stub(fse, 'writeJsonSync').callsFake((_, json) => {
      saved = json
    })
    const body =
      '<p style="text-align:center;"><i>a</i> <em>b</em> <strike>c</strike> <s>d</s></p><h5>e</h5><h6>f</h6>'
    await cmsOperations.save.saveJson('test.json', {body})
    sinon.restore()
    chai.expect(saved.body).to.equal(body)
  })

  /**
   * cmsOperations.save.saveHtml
   *
   */
  it('cmsOperations.save.saveHtml()', async () => {
    sinon.stub(fse, 'writeFile').callsFake(() => {
      return null
    })
    sinon.stub(fse, 'ensureDir').resolves()

    var res = await cmsOperations.save.saveHtml('test.json', {})
    chai.expect(res).to.be.equal(true)

    sinon.restore()
  })
})

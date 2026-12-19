import chai from 'chai'
import sinonChai from 'sinon-chai'
var expect = chai.expect
chai.use(sinonChai)
import sinon from 'sinon'
import path from 'path'
import fse from 'fs-extra'
import {config} from '../../../../src/cli/index.js'
config.set({root: path.join(process.cwd(), 'tests', 'unit', 'fixtures')})

import {cmsTemplates} from '../../../../src/cli/index.js'
import {cmsData} from '../../../../src/cli/index.js'
import {Manager} from '../../../../src/cli/index.js'
describe('cmsTemplates', function () {
  let fixture
  before(async () => {
    await Manager.instance.init()
    fixture = {
      articleEach: fse.readFileSync(
        path.join(
          process.cwd(),
          'tests',
          'unit',
          'fixtures',
          'themes',
          'default',
          'templates',
          'article-each-abe.html',
        ),
        'utf-8',
      ),
    }
  })

  /**
   * cmsTemplates.encodeAbeTagAsComment
   *
   */
  it('cmsTemplates.encodeAbeTagAsComment()', function () {
    var validDataAbe = sinon.stub(cmsData.regex, 'validDataAbe')
    validDataAbe.returns('')

    // test
    var txt = cmsTemplates.encodeAbeTagAsComment(fixture.articleEach)
    chai.expect(txt.indexOf('{')).to.equal(-1)

    sinon.assert.calledOnce(cmsData.regex.validDataAbe)
    sinon.restore()
  })
})

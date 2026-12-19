import chai from 'chai'
import sinonChai from 'sinon-chai'
var expect = chai.expect
chai.use(sinonChai)
import sinon from 'sinon'
import path from 'path'
import {config} from '../../../../src/cli/index.js'
config.set({root: path.join(process.cwd(), 'tests', 'unit', 'fixtures')})

import {cmsTemplates} from '../../../../src/cli/index.js'
describe('cmsTemplates', function () {
  /**
   * cmsTemplates.insertDebugtoolUtilities
   *
   */
  it('cmsTemplates.insertDebugtoolUtilities()', function () {
    var txt = cmsTemplates.insertDebugtoolUtilities('</body>', false)
    chai.expect(txt.length).to.above(10)
  })
})

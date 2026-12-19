import chai from 'chai'
import sinonChai from 'sinon-chai'
var expect = chai.expect
chai.use(sinonChai)
import sinon from 'sinon'
import path from 'path'
import fse from 'fs-extra'
import {config} from '../../../../src/cli/index.js'
config.set({root: path.join(process.cwd(), 'tests', 'unit', 'fixtures')})

import {cmsEditor} from '../../../../src/cli/index.js'
describe('Form', function () {
  /**
   * getTemplatesTexts
   *
   */
  it('new Form', function () {
    // stub
    var sinonInstance = sinon.sandbox
    // sinonInstance.stub(fse, 'readFileSync');

    var form = new cmsEditor.form()
    form.add({key: 'test'})
    chai.expect(form._form.default.item[0].key).to.be.equal('test')
    chai.expect(form.contains('test')).to.be.equal(true)
    chai.expect(form.form.default.item.length).to.be.above(0)
  })
})

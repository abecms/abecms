import chai from 'chai'
import sinonChai from 'sinon-chai'
chai.use(sinonChai)
import path from 'path'
import {config} from '../../../../../src/cli/index.js'
config.set({root: path.join(process.cwd(), 'tests', 'unit', 'fixtures')})

import data from '../../../fixtures/editor/compileAbeData.json' with {type: 'json'}
import compileAbe from '../../../../../src/cli/cms/editor/handlebars/compileAbe.js'
import abeEngine from '../../../../../src/cli/cms/editor/handlebars/abeEngine.js'

describe('compileAbe', function () {
  before(function (done) {
    abeEngine.instance.content = data.compileSimpleText.content
    done()
  })

  /**
   * compileAbe.group
   *
   */
  it('compileAbe.text', function () {
    abeEngine.instance.content = data.compileSimpleText.content
    var result = compileAbe(data.compileSimpleText.argumentSimpleText)

    chai.expect(result).to.be.a('string')
    chai.expect(result).to.be.equal('test value')
  })

  /**
   * compileAbe.group
   *
   */
  it('compileAbe.rte', function () {
    abeEngine.instance.content = data.compileRTE.content
    var result = compileAbe(data.compileRTE.argumentRTE)

    chai.expect(result).to.be.a('object')
    chai.expect(result.string).to.be.equal('alert(1);<div>value</div>')
  })
})

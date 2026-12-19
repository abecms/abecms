import chai from 'chai'
import sinonChai from 'sinon-chai'
var expect = chai.expect
chai.use(sinonChai)
import sinon from 'sinon'
import path from 'path'
import events from 'events'
import child_process from 'child_process'
import {config} from '../../src/cli/index.js'
config.set({root: path.join(import.meta.dirname, 'fixtures')})

import {Manager} from '../../src/cli/index.js'
import {abeExtend} from '../../src/cli/index.js'
describe('Process', function () {
  it('abeExtend.plugins.instance.getProcess()', function () {
    var file = abeExtend.plugins.instance.getProcess('test')
    chai.expect(file).to.not.be.null
  })

  it('abeExtend.process', function () {
    var fakeChild = (this.fakeChild = {
      stdout: new events.EventEmitter(),
      stderr: new events.EventEmitter(),
      on: function () {},
    })

    sinon.stub(child_process, 'fork').callsFake(() => {
      return fakeChild
    })

    var proc = abeExtend.process('generate-posts', [''], () => {})
    chai.expect(proc).to.be.true

    sinon.restore()
  })
})

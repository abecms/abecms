import chai from 'chai'
import path from 'path'
import sinon from 'sinon'
import sinonChai from 'sinon-chai'

import {Manager, config, coreUtils} from '../../../../src/cli/index.js'

config.set({root: path.join(process.cwd(), 'tests', 'unit', 'fixtures')})

chai.use(sinonChai)
const expect = chai.expect

// what another server instance of the site does: change the shared version
const otherInstanceChanges = (name) => coreUtils.shared.bump(name)

describe('Manager caches shared between instances', function () {
  before(async () => {
    await Manager.instance.init()
  })

  afterEach(() => sinon.restore())

  it('sync() reloads the list another instance changed, once', async function () {
    const updateList = sinon.stub(Manager.instance, 'updateList').resolves()
    await Manager.instance.sync()
    expect(updateList).to.not.have.been.called

    otherInstanceChanges('posts')
    await Promise.all([Manager.instance.sync(), Manager.instance.sync()])
    expect(updateList.callCount).to.equal(1)

    await Manager.instance.sync()
    expect(updateList.callCount).to.equal(1)
  })

  it('a change of this instance does not reload its own list', async function () {
    const updateList = sinon.stub(Manager.instance, 'updateList').resolves()
    Manager.instance.changed('posts')
    await Manager.instance.sync()
    expect(updateList).to.not.have.been.called
  })

  it('a change missed between two of ours reloads the list', async function () {
    const updateList = sinon.stub(Manager.instance, 'updateList').resolves()
    otherInstanceChanges('posts')
    Manager.instance.changed('posts')
    await Manager.instance.sync()
    expect(updateList.callCount).to.equal(1)
  })

  it('references and thumbs are read again after a change', async function () {
    Manager.instance.getReferences()
    Manager.instance.getThumbsList()
    otherInstanceChanges('references')
    otherInstanceChanges('thumbs')
    await Manager.instance.sync()
    expect(Manager.instance._references).to.equal(null)
    expect(Manager.instance._thumbs).to.equal(null)
    expect(Manager.instance.getReferences()).to.be.an('object')
  })

  it('a process runs once for the site', function () {
    expect(Manager.instance.addProcess('job-test')).to.be.true
    expect(Manager.instance.isProcessRunning('job-test')).to.be.true
    Manager.instance.removeProcess('job-test')
    expect(Manager.instance.isProcessRunning('job-test')).to.be.false
  })
})

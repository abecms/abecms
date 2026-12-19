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
import {User} from '../../../../src/cli/index.js'
describe('cmsOperations', function () {
  it('cmsOperations.initSite()', function (done) {
    const create = new cmsOperations.initSite()
    const uadd = sinon.stub(User.operations, 'add')
    uadd.returns({success: 1, user: {id: 1}})
    const chdir = sinon.stub(process, 'chdir')
    const stubadd = sinon.stub(create, 'addFolder').callsFake(() => {
      return Promise.resolve()
    })

    create.init(process.cwd()).then(
      function (resSave) {
        sinon.assert.callCount(stubadd, 7)
        sinon.assert.callCount(chdir, 1)
        stubadd.restore()
        chdir.restore()
        uadd.restore()

        done()
      }.bind(this),
    )
  })

  it('cmsOperations.initSite updateSecurity()', function (done) {
    const create = new cmsOperations.initSite()
    const stubConf = sinon.stub(config, 'save').callsFake((p) => {
      return p
    })
    const stubRead = sinon.stub(User.manager.instance, 'read')
    const stubUpdate = sinon.stub(User.manager.instance, 'update')
    const uadd = sinon.stub(User.operations, 'add')
    const uactivate = sinon.stub(User.operations, 'activate')
    uadd.returns({success: 1, user: {id: 1}})
    uactivate.returns(true)
    stubRead.returns({})
    stubUpdate.returns(true)

    const u = {
      username: 'nametest',
      name: 'nametest',
      email: 'email',
      password: 'password',
      role: {
        workflow: 'admin',
        name: 'Admin',
      },
    }

    create
      .updateSecurity({
        security: true,
        username: 'nametest',
        email: 'email',
        password: 'password',
      })
      .then(
        function (resSave) {
          sinon.assert.callCount(stubConf, 1)
          uadd.calledWith(u)
          sinon.assert.callCount(uadd, 1)
          sinon.assert.callCount(uactivate, 1)

          sinon.restore()
          done()
        }.bind(this),
      )
  })
})

import chai from 'chai'
import sinon from 'sinon'

import {config} from '../../../src/cli/index.js'
import route from '../../../src/server/routes/post-list-url-save.js'

const expect = chai.expect

// The roles page's save
describe('POST /abe/list-url/save', function () {
  let routes

  beforeEach(function () {
    routes = config.users.routes
    config.users.routes = {admin: ['.*'], review: ['/abe/editor.*']}
  })

  afterEach(function () {
    config.users.routes = routes
    sinon.restore()
  })

  function post(body) {
    const res = {
      headers: {},
      set(name, value) {
        this.headers[name] = value
      },
      send(text) {
        this.body = JSON.parse(text)
      },
    }
    route({body}, res)
    return res
  }

  it('saves in a site whose abe.json has no user setting', function () {
    sinon.stub(config, 'getLocalConfig').returns({})
    const save = sinon.stub(config, 'save')

    const res = post({editor: ['/abe/editor.*'], admin: ['/nope']})

    expect(res.body.success).to.equal(1)
    expect(save.firstCall.args[0]).to.deep.equal({
      users: {routes: {editor: ['/abe/editor.*']}},
    })
    // admin is never saved, and the other roles keep their routes
    expect(config.users.routes).to.deep.equal({
      admin: ['.*'],
      review: ['/abe/editor.*'],
      editor: ['/abe/editor.*'],
    })
  })
})

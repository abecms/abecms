import chai from 'chai'
import {promisify} from 'util'

import {SharedSessionStore} from '../../../src/server/middlewares/sessionStore.js'

const expect = chai.expect

describe('SharedSessionStore', function () {
  // two stores on the same file: two server instances
  const one = new SharedSessionStore()
  const two = new SharedSessionStore({ttl: 1000})
  const call = (store, name, ...args) =>
    promisify(store[name].bind(store))(...args)

  beforeEach(() => call(one, 'clear'))

  it('a session set by one instance is read by another', async function () {
    await call(one, 'set', 'sid1', {cookie: {}, flash: {info: ['hi']}})
    expect(await call(two, 'get', 'sid1')).to.deep.equal({
      cookie: {},
      flash: {info: ['hi']},
    })
    expect(await call(two, 'length')).to.equal(1)
  })

  it('an expired session is not returned', async function () {
    const past = new Date(Date.now() - 1000).toISOString()
    await call(one, 'set', 'old', {cookie: {expires: past}})
    expect(await call(two, 'get', 'old')).to.equal(null)
    expect(await call(two, 'length')).to.equal(0)
  })

  it('touch() extends and destroy() removes a session', async function () {
    await call(two, 'set', 'sid2', {cookie: {}})
    const future = new Date(Date.now() + 60000).toISOString()
    await call(one, 'touch', 'sid2', {cookie: {expires: future}})
    expect(await call(one, 'get', 'sid2')).to.not.equal(null)
    await call(one, 'destroy', 'sid2')
    expect(await call(two, 'get', 'sid2')).to.equal(null)
  })
})

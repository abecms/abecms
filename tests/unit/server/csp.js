import chai from 'chai'
import Handlebars from 'handlebars'

import {config} from '../../../src/cli/index.js'
import csp, {
  cspNonce,
  backOfficePolicy,
  previewPolicy,
} from '../../../src/server/middlewares/csp.js'

const expect = chai.expect

function run(path) {
  const headers = {}
  const res = {
    locals: {},
    setHeader: (name, value) => (headers[name] = value),
  }
  let seen
  csp({path}, res, () => {
    // what a template compiled by a route gets while the request runs
    seen = Handlebars.compile('{{cspNonce}}')({}, {helpers: {cspNonce}})
  })
  return {headers, nonce: res.locals.cspNonce, seen}
}

describe('CSP middleware', function () {
  it('gives the back office a policy with a fresh nonce', function () {
    const one = run('/abe/users/list')
    const two = run('/abe/users/list')
    const policy = one.headers['Content-Security-Policy']
    expect(one.nonce).to.match(/^[A-Za-z0-9_-]{22}$/)
    expect(two.nonce).to.not.equal(one.nonce)
    expect(policy).to.include(`script-src 'self' 'nonce-${one.nonce}'`)
    expect(policy).to.include("object-src 'none'")
    expect(policy).to.include("form-action 'self'")
    expect(policy).to.not.match(/script-src[^;]*'unsafe-inline'/)
  })

  it('templates rendered during the request get its nonce', function () {
    const {nonce, seen} = run('/abe/structure')
    expect(seen).to.equal(nonce)
    expect(cspNonce()).to.equal('')
  })

  it('leaves scripts free on the editor, whose preview inherits it', function () {
    for (const path of ['/abe/editor', '/abe/editor/a.html', '/abe/page/a']) {
      expect(run(path).headers['Content-Security-Policy']).to.equal(
        previewPolicy(),
      )
    }
    expect(previewPolicy()).to.not.include('script-src')
  })

  it('does not touch the public site', function () {
    expect(run('/index.html').headers).to.deep.equal({})
  })

  it('takes the sources added in config.csp, and can be turned off', function () {
    const saved = config.csp
    try {
      config.csp = {...saved, scriptSrc: ['https://scripts.example']}
      expect(backOfficePolicy('n')).to.match(
        /script-src [^;]*https:\/\/scripts\.example/,
      )
      config.csp = {...saved, enable: false}
      expect(run('/abe/users/list').headers).to.deep.equal({})
    } finally {
      config.csp = saved
    }
  })
})

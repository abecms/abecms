import chai from 'chai'
import fse from 'fs-extra'
import os from 'os'
import path from 'path'

import {
  ensureSecrets,
  SECRETS_FILE,
} from '../../../../src/cli/core/config/secrets.js'

const {expect} = chai

describe('config secrets', function () {
  let root
  beforeEach(function () {
    root = fse.mkdtempSync(path.join(os.tmpdir(), 'abe-secrets-'))
  })
  afterEach(function () {
    fse.removeSync(root)
  })

  const conf = (extra = {}) => ({
    root,
    sessionSecret: null,
    users: {secret: null},
    ...extra,
  })

  it('refuses the legacy hard-coded defaults and generates random secrets', function () {
    const c = conf({sessionSecret: 'ThIsIsAbE', users: {secret: 'GoNinjaGo'}})
    const origin = ensureSecrets(c, {})
    expect(origin).to.deep.equal({session: 'file', jwt: 'file'})
    expect(c.sessionSecret).to.not.equal('ThIsIsAbE')
    expect(c.users.secret).to.not.equal('GoNinjaGo')
    expect(c.sessionSecret).to.have.length.of.at.least(32)
    expect(c.sessionSecret).to.not.equal(c.users.secret)
  })

  it('keeps generated secrets across restarts in a 0600 file', function () {
    const first = conf()
    ensureSecrets(first, {})
    const second = conf()
    ensureSecrets(second, {})
    expect(second.sessionSecret).to.equal(first.sessionSecret)
    expect(second.users.secret).to.equal(first.users.secret)
    if (process.platform !== 'win32') {
      const mode = fse.statSync(path.join(root, SECRETS_FILE)).mode & 0o777
      expect(mode).to.equal(0o600)
    }
  })

  it('prefers the environment, then the site config, and writes no file then', function () {
    const c = conf({
      users: {secret: 'a-site-specific-jwt-secret-of-enough-length'},
    })
    const origin = ensureSecrets(c, {
      ABE_SESSION_SECRET: 'an-env-session-secret-of-enough-length',
    })
    expect(origin).to.deep.equal({session: 'env', jwt: 'config'})
    expect(c.sessionSecret).to.equal('an-env-session-secret-of-enough-length')
    expect(c.users.secret).to.equal(
      'a-site-specific-jwt-secret-of-enough-length',
    )
    expect(fse.existsSync(path.join(root, SECRETS_FILE))).to.equal(false)
  })
})

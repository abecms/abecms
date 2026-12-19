import chai from 'chai'
import * as jwt from '../../../src/cli/users/jwt.js'
describe('users/jwt', function () {
  var secret = 'a-test-secret-that-is-long-enough-123456'

  it('round-trips a payload', function () {
    var token = jwt.encode({iss: 3, name: 'é'}, secret)
    chai.expect(jwt.decode(token, secret)).to.deep.equal({iss: 3, name: 'é'})
  })

  it('refuses another key, another algorithm or a tampered payload', function () {
    var token = jwt.encode({iss: 3}, secret)
    chai.expect(() => jwt.decode(token, 'other-secret')).to.throw()

    var parts = token.split('.')
    var none = Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')
    chai.expect(() => jwt.decode(`${none}.${parts[1]}.`, secret)).to.throw()

    var admin = Buffer.from('{"iss":1}').toString('base64url')
    chai
      .expect(() => jwt.decode(`${parts[0]}.${admin}.${parts[2]}`, secret))
      .to.throw()
    chai.expect(() => jwt.decode('a.b', secret)).to.throw()
  })

  it('checks exp and nbf in seconds', function () {
    var now = Date.UTC(2026, 0, 1)
    var s = now / 1000
    chai
      .expect(() => jwt.decode(jwt.encode({exp: s}, secret), secret, now))
      .to.throw()
    chai
      .expect(jwt.decode(jwt.encode({exp: s + 1}, secret), secret, now).exp)
      .to.equal(s + 1)
    chai
      .expect(() => jwt.decode(jwt.encode({nbf: s + 10}, secret), secret, now))
      .to.throw()
  })

  it('needs a secret', function () {
    chai.expect(() => jwt.encode({}, '')).to.throw()
    chai.expect(() => jwt.decode('a.b.c', null)).to.throw()
  })
})

import chai from 'chai'
import sinonChai from 'sinon-chai'
var expect = chai.expect
chai.use(sinonChai)
import sinon from 'sinon'
import fs from 'fs-extra'
import path from 'path'
import bcrypt from 'bcryptjs'
import Cookies from 'cookies'
import * as jwt from '../../../src/cli/users/jwt.js'
import {Handlebars} from '../../../src/cli/index.js'
import {coreUtils} from '../../../src/cli/index.js'
import {config} from '../../../src/cli/index.js'
config.set({root: path.join(process.cwd(), 'tests', 'unit', 'fixtures')})

import {User} from '../../../src/cli/index.js'
describe('User.utils', function () {
  let fixture
  before(function () {
    config.users.enable = true
    fixture = {
      htmlIsAuthorized: fs.readFileSync(
        path.join(
          process.cwd(),
          'tests',
          'unit',
          'fixtures',
          'themes',
          'default',
          'templates',
          'isAuthorized.html',
        ),
        'utf8',
      ),
      htmlIsAuthorizedTrue: fs.readFileSync(
        path.join(
          process.cwd(),
          'tests',
          'unit',
          'fixtures',
          'themes',
          'default',
          'templates',
          'isAuthorizedTrue.html',
        ),
        'utf8',
      ),
      users: JSON.parse(
        fs.readFileSync(
          path.join(
            process.cwd(),
            'tests',
            'unit',
            'fixtures',
            'users',
            'users.json',
          ),
          'utf8',
        ),
      ),
    }
  })

  it('User.utils.getUserRoutes', function () {
    var role = User.utils.getUserRoutes('review')
    chai.expect(role).to.not.be.undefined
    chai.expect(role.length).to.above(0)
  })

  it('User.utils.findByUsername', function (done) {
    var stub = sinon.stub(User.manager.instance, 'get')
    stub.returns(JSON.parse(JSON.stringify(fixture.users)))

    // test
    User.utils.findByUsername('test', function (err, user) {
      chai.expect(err).to.be.null
      chai.expect(user).to.not.be.undefined
      chai.expect(user.username).to.equal('test')

      // unstub
      sinon.assert.calledOnce(User.manager.instance.get)
      sinon.restore()
      done()
    })
  })

  // TODO: fix
  // it('User.utils.findByEmail', function(done){
  //   var stub = sinon.stub(User.manager.instance, 'get');
  //   stub.returns(JSON.parse(JSON.stringify(fixture.users)))

  //   // test
  //   User.utils.findByEmail("admin@test.com", function (err, user) {
  //     chai.expect(err).to.be.null
  //     chai.expect(user).to.not.be.undefined
  //     chai.expect(user.username).to.equal('test')

  //     // unstub
  //     sinon.assert.calledOnce(User.manager.instance.get)
  //     sinon.restore()
  //     done()
  //   })
  // })

  // it('User.utils.findByResetPasswordToken', function(done){
  //   var stub = sinon.stub(User.manager.instance, 'get');
  //   stub.returns(JSON.parse(JSON.stringify(fixture.users)))

  //   // test
  //   User.utils.findByResetPasswordToken("token", function (err, user) {
  //     chai.expect(err).to.be.null
  //     chai.expect(user).to.not.be.undefined
  //     chai.expect(user.username).to.equal('test')

  //     //unstub
  //     sinon.assert.calledOnce(User.manager.instance.get)
  //     sinon.restore()
  //     done()
  //   })
  // })

  it('User.utils.decodeUser', function () {
    var secret = config.users.secret
    config.users.secret = 'a-test-secret-that-is-long-enough-123456'
    var user = JSON.parse(JSON.stringify(fixture.users))[0]
    var token = User.utils.createToken(user)

    var fromCookie = User.utils.decodeUser(
      {headers: {cookie: 'x-access-token=' + token}},
      {},
    )
    chai.expect(fromCookie.iss).to.equal(user.id)
    var fromBearer = User.utils.decodeUser(
      {headers: {authorization: 'Bearer ' + token}},
      {},
    )
    chai.expect(fromBearer.iss).to.equal(user.id)
    // never from the query string
    var fromQuery = User.utils.decodeUser(
      {headers: {}, query: {token: token}},
      {},
    )
    chai.expect(fromQuery).to.deep.equal({})

    config.users.secret = secret
  })

  it('User.utils.verifyToken', function () {
    var secret = config.users.secret
    config.users.secret = 'a-test-secret-that-is-long-enough-123456'
    var good = jwt.encode(
      {iss: 1, exp: Math.floor(Date.now() / 1000) + 60},
      config.users.secret,
    )
    chai.expect(User.utils.verifyToken(good).iss).to.equal(1)

    var expired = jwt.encode(
      {iss: 1, exp: Math.floor(Date.now() / 1000) - 60},
      config.users.secret,
    )
    chai.expect(User.utils.verifyToken(expired)).to.equal(null)
    var forged = jwt.encode({iss: 1}, 'another-secret')
    chai.expect(User.utils.verifyToken(forged)).to.equal(null)
    chai.expect(User.utils.verifyToken('')).to.equal(null)
    chai.expect(User.utils.verifyToken(undefined)).to.equal(null)
    config.users.secret = secret
  })

  it('User.utils.userFromToken', function () {
    var secret = config.users.secret
    config.users.secret = 'a-test-secret-that-is-long-enough-123456'
    var user = Object.assign(JSON.parse(JSON.stringify(fixture.users))[0], {
      actif: 1,
    })
    var revoked = sinon
      .stub(User.manager.instance, 'isTokenRevoked')
      .returns(false)
    var stubFind = sinon.stub(User.manager.instance, 'findById').returns(user)
    var decoded = User.utils.verifyToken(User.utils.createToken(user))

    chai.expect(User.utils.userFromToken(decoded)).to.equal(user)
    user.tokenVersion = 1
    chai.expect(User.utils.userFromToken(decoded)).to.equal(null)
    user.tokenVersion = 0
    revoked.returns(true)
    chai.expect(User.utils.userFromToken(decoded)).to.equal(null)
    revoked.returns(false)
    user.actif = 0
    chai.expect(User.utils.userFromToken(decoded)).to.equal(null)
    chai.expect(User.utils.userFromToken(null)).to.equal(null)

    sinon.restore()
    config.users.secret = secret
  })

  it('User.utils.normalizeRoute and isAbeRestrictedUrl', function () {
    chai
      .expect(User.utils.normalizeRoute('/ABE//users/List?x=/abe/rest/'))
      .to.equal('/abe/users/list')
    chai
      .expect(User.utils.normalizeRoute('/abe/%55sers'))
      .to.equal('/abe/users')

    chai.expect(User.utils.isAbeRestrictedUrl('/abe/editor')).to.equal(true)
    chai.expect(User.utils.isAbeRestrictedUrl('/ABE/editor')).to.equal(true)
    chai
      .expect(User.utils.isAbeRestrictedUrl('/abe/editor?r=/abe/rest/'))
      .to.equal(true)
    chai.expect(User.utils.isAbeRestrictedUrl('/abe/rest/posts')).to.equal(true)
    chai
      .expect(User.utils.isAbeRestrictedUrl('/abe/users/login'))
      .to.equal(false)
    chai
      .expect(User.utils.isAbeRestrictedUrl('/abe/rest/post/index.html'))
      .to.equal(false)
    chai.expect(User.utils.isAbeRestrictedUrl('/index.html')).to.equal(false)

    // the login pages' styles and logos, and nothing else of /abecms
    chai
      .expect(User.utils.isAbeRestrictedUrl('/abecms/ui/ui.css'))
      .to.equal(false)
    chai
      .expect(User.utils.isAbeRestrictedUrl('/abecms/image/brand/logo.svg'))
      .to.equal(false)
    chai
      .expect(User.utils.isAbeRestrictedUrl('/abecms/ui/post-list.js'))
      .to.equal(true)
    chai
      .expect(
        User.utils.isAbeRestrictedUrl('/abecms/image/brand/../../ui/x.js'),
      )
      .to.equal(true)
    chai
      .expect(
        User.utils.isAbeRestrictedUrl('/abecms/image/brand/%2e%2e/secret'),
      )
      .to.equal(true)
  })

  it('User.utils.getAll', function () {
    var stubGet = sinon.stub(User.manager.instance, 'get')
    stubGet.returns(JSON.parse(JSON.stringify(fixture.users)))

    var bdd = User.utils.getAll()
    chai.expect(bdd).to.not.be.undefined
    chai.expect(bdd[0].username).to.equal('test')

    sinon.assert.calledOnce(User.manager.instance.get)
    sinon.restore()
  })

  it('User.utils.isValid', function () {
    var stubHashSync = sinon.stub(bcrypt, 'compareSync')
    stubHashSync.returns(true)

    // test
    var res = User.utils.isValid(JSON.parse(JSON.stringify(fixture.users))[0])
    chai.expect(res).to.be.equal(true)

    // unstub
    sinon.assert.calledOnce(bcrypt.compareSync)
    sinon.restore()
  })

  it('User.utils.findSync', function () {
    var stubFind = sinon.stub(User.manager.instance, 'findById')
    stubFind.returns(JSON.parse(JSON.stringify(fixture.users))[0])

    // test
    var user = User.utils.findSync(1)
    chai.expect(user).to.not.be.undefined
    chai.expect(user.username).to.equal('test')

    // unstub
    sinon.assert.calledOnceWithExactly(User.manager.instance.findById, 1)
    sinon.restore()
  })

  it('User.utils.find', function (done) {
    var stubGet = sinon.stub(User.manager.instance, 'get')
    stubGet.returns(JSON.parse(JSON.stringify(fixture.users)))

    // test
    var user = User.utils.find(1, function (err, user) {
      chai.expect(user).to.not.be.undefined
      chai.expect(user.username).to.equal('test')

      // unstub
      sinon.assert.calledOnce(User.manager.instance.get)
      sinon.restore()
      done()
    })
  })

  it('User.utils.checkSameEmail', function () {
    var stubGet = sinon.stub(User.manager.instance, 'get')
    stubGet.returns(JSON.parse(JSON.stringify(fixture.users)))

    // test
    var user = JSON.parse(JSON.stringify(fixture.users))[0]
    user.id = 2
    var res = User.utils.checkSameEmail(user)
    chai.expect(res.success).to.equal(0)

    // unstub
    sinon.assert.calledOnce(User.manager.instance.get)
    sinon.restore()
  })

  it('User.utils.getRole', function () {
    // test
    var user = JSON.parse(JSON.stringify(fixture.users))[0]
    user.role = 'admin'
    var res = User.utils.getRole(JSON.parse(JSON.stringify(fixture.users))[0])
    chai.expect(res.role).to.not.be.equal('admin')
  })

  it('User.utils.commonPassword', function () {
    // test
    var user = JSON.parse(JSON.stringify(fixture.users))[0]
    user.password = 'password'
    var res = User.utils.commonPassword(user)
    chai.expect(res.success).to.be.equal(0)
  })

  it('User.utils.commonPassword checks each user against its own name only', function () {
    var strong = 'Vq8#rTz!4mLp@2wX'
    // a password equal to the username is refused...
    var first = User.utils.commonPassword({username: strong, password: strong})
    chai.expect(first.success).to.be.equal(0)
    // ...but the previous call's username must not be checked again
    var second = User.utils.commonPassword({username: 'bob', password: strong})
    chai.expect(second.success).to.be.equal(1)
  })

  it('User.utils.publicUser keeps only what the back office shows', function () {
    var user = User.utils.publicUser({
      id: 3,
      username: 'jane',
      name: 'Jane',
      email: 'jane@example.test',
      password: '$2a$10$hash',
      tokenVersion: 4,
      savedSearches: [{title: 'mine', search: 'jane'}],
      role: {name: 'editor', workflow: 'editor'},
      actif: '1',
    })
    chai.expect(user).to.deep.equal({
      id: 3,
      username: 'jane',
      name: 'Jane',
      email: 'jane@example.test',
      role: 'editor',
      actif: 1,
    })
  })

  it('User.utils.encryptPassword', function () {
    var stubGenSaltSync = sinon.stub(bcrypt, 'genSaltSync')
    stubGenSaltSync.returns(10)
    var stubHashSync = sinon.stub(bcrypt, 'hashSync')
    stubHashSync.returns('test2')

    // test
    var user = JSON.parse(JSON.stringify(fixture.users))[0]
    user.password = 'password'
    var res = User.utils.encryptPassword(10, 'test')
    chai.expect(res).to.not.be.equal('test')

    // unstub
    sinon.assert.calledOnce(bcrypt.genSaltSync)
    sinon.assert.calledOnce(bcrypt.hashSync)
    sinon.restore()
  })

  it('User.utils.isUserAllowedOnRoute', function () {
    // test
    var user = JSON.parse(JSON.stringify(fixture.users))[0]
    var res = User.utils.isUserAllowedOnRoute('admin', '/abe/test')
    chai.expect(res).to.be.equal(true)

    var res = User.utils.isUserAllowedOnRoute('review', '/abe/truc')
    chai.expect(res).to.be.equal(false)

    // a role allowed on a route is not allowed on routes that only contain it
    var roles = config.users.routes
    config.users.routes = {review: ['/abe/editor.*']}
    chai
      .expect(User.utils.isUserAllowedOnRoute('review', '/abe/editor/x'))
      .to.be.equal(true)
    chai
      .expect(
        User.utils.isUserAllowedOnRoute(
          'review',
          '/abe/users/list?r=/abe/editor',
        ),
      )
      .to.be.equal(false)
    config.users.routes = roles
  })

  it('User.utils.getUserWorkflow', function () {
    // test
    config.users.enable = false
    var res = User.utils.getUserWorkflow()
    chai.expect(res.length).to.be.equal(2)

    config.users.enable = true
    var res = User.utils.getUserWorkflow('draft', 'admin')
    chai.expect(res.length).to.be.equal(2)
    // unstub
  })

  it('User.utils.loginLimitTry', function (done) {
    // test
    var res = User.utils.loginLimitTry().then(function () {
      done()
    })

    // unstub
  })
})

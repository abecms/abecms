var chai = require('chai')
var sinonChai = require('sinon-chai')
var expect = chai.expect
chai.use(sinonChai)
var sinon = require('sinon')
var fs = require('fs-extra')
var path = require('path')

var coreUtils = require('../../../src/cli').coreUtils
var config = require('../../../src/cli').config
config.set({root: path.join(process.cwd(), 'tests', 'unit', 'fixtures')})

var User = require('../../../src/cli').User

describe('User.manager', function () {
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

  it('User.manager.instance.get', function () {
    var stubRead = sinon.stub(User.manager.instance, 'read')
    stubRead.returns(JSON.parse(JSON.stringify(fixture.users)))

    // test
    var res = User.manager.instance.get()
    chai.expect(res.length).to.be.above(0)

    // unstub
    sinon.restore()
  })

  describe('SQLite store', function () {
    var os = require('os')
    var manager
    var dir
    var saved

    beforeEach(function () {
      manager = User.manager.instance
      saved = {
        db: manager._db,
        dbFile: manager._dbFile,
        legacy: manager._legacyFile,
      }
      dir = fs.mkdtempSync(path.join(os.tmpdir(), 'abe-users-'))
      manager._db = null
      manager._dbFile = path.join(dir, 'users.sqlite')
      manager._legacyFile = path.join(dir, 'users.json')
    })

    afterEach(function () {
      manager.close()
      manager._db = saved.db
      manager._dbFile = saved.dbFile
      manager._legacyFile = saved.legacy
      fs.rmSync(dir, {recursive: true, force: true})
      sinon.restore()
    })

    it('imports a legacy users.json once', function () {
      fs.writeJsonSync(manager._legacyFile, fixture.users)
      var users = manager.read()
      chai
        .expect(users.map((u) => u.username))
        .to.deep.equal(fixture.users.map((u) => u.username))
      chai.expect(fs.existsSync(manager._legacyFile)).to.equal(false)
      chai
        .expect(fs.existsSync(manager._legacyFile + '.migrated'))
        .to.equal(true)
      chai
        .expect(manager.findById(fixture.users[0].id).email)
        .to.equal(fixture.users[0].email)
      chai
        .expect(manager.findByEmail(fixture.users[0].email).id)
        .to.equal(fixture.users[0].id)
    })

    it('creates an active first admin with a random password', function () {
      sinon.stub(console, 'log')
      var users = manager.read()
      chai.expect(users.length).to.equal(1)
      chai.expect(users[0].actif).to.equal(1)
      chai.expect(users[0].role.workflow).to.equal('admin')
      chai.expect(User.utils.isValid(users[0], 'Adm1n@test')).to.equal(false)
    })

    it('writes every change and is read back by another connection', function () {
      fs.writeJsonSync(manager._legacyFile, fixture.users)
      var users = manager.read()
      users[0].name = 'Renamed'
      manager.update(users)
      manager.close()
      chai.expect(manager.read()[0].name).to.equal('Renamed')
    })

    it('revokes single tokens', function () {
      fs.writeJsonSync(manager._legacyFile, fixture.users)
      chai.expect(manager.isTokenRevoked('abc')).to.equal(false)
      manager.revokeToken('abc', Math.floor(Date.now() / 1000) + 60)
      chai.expect(manager.isTokenRevoked('abc')).to.equal(true)
    })
  })

  it('User.manager.instance.update', function () {
    var stubSave = sinon.stub(User.manager.instance, 'save')
    stubSave.returns(JSON.parse(JSON.stringify(fixture.users)))

    // test
    var res = User.manager.instance.update()
    chai.expect(res).to.be.equal(true)

    // unstub
    sinon.assert.calledOnce(User.manager.instance.save)
    sinon.restore()
  })
})
describe('User.manager lookups', function () {
  let users
  before(function () {
    config.users.enable = true
    users = JSON.parse(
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
    )
  })
  beforeEach(function () {
    // the lookups query the (temporary) database
    sinon.stub(console, 'log')
    User.manager.instance.update(JSON.parse(JSON.stringify(users)))
  })
  afterEach(function () {
    sinon.restore()
  })

  it('findByEmail returns the matching user', function () {
    var res = User.manager.instance.findByEmail(users[0].email)
    chai.expect(res.id).to.equal(users[0].id)
  })

  it('findByEmail returns false for an unknown email', function () {
    chai
      .expect(User.manager.instance.findByEmail('nobody@example.test'))
      .to.equal(false)
  })

  it('findByResetPasswordToken returns false for an unknown token', function () {
    chai
      .expect(User.manager.instance.findByResetPasswordToken('unknown-token'))
      .to.equal(false)
  })
})

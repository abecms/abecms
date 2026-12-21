import os from 'os'
import crypto from 'crypto'
import chai from 'chai'
import sinonChai from 'sinon-chai'
var expect = chai.expect
chai.use(sinonChai)
import sinon from 'sinon'
import fs from 'fs-extra'
import path from 'path'
import {coreUtils} from '../../../src/cli/index.js'
import {config} from '../../../src/cli/index.js'
config.set({root: path.join(process.cwd(), 'tests', 'unit', 'fixtures')})

import {User} from '../../../src/cli/index.js'
import {randomPassword} from '../../../src/cli/users/manager.js'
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

    it('open() creates the first admin and prints its password', function () {
      var log = sinon.stub(console, 'log')
      chai.expect(manager.open()).to.equal(true)
      chai.expect(fs.existsSync(manager._dbFile)).to.equal(true)
      chai.expect(manager.count(manager._db)).to.equal(1)
      chai
        .expect(log.args.flat().join(' '))
        .to.match(/first admin created: username "[^"]+", password "[^"]+"/)
    })

    it('open() leaves the store closed when the login is off', function () {
      config.users.enable = false
      try {
        chai.expect(manager.open()).to.equal(false)
      } finally {
        config.users.enable = true
      }
      chai.expect(manager._db).to.equal(null)
      chai.expect(fs.existsSync(manager._dbFile)).to.equal(false)
    })

    it('draws the first admin password again when the rules refuse it', function () {
      // 18 zero bytes give "AAAA...", three repeated characters and more
      var draw = sinon.stub(crypto, 'randomBytes')
      draw.onFirstCall().returns(Buffer.alloc(18))
      draw.callThrough()
      var password = randomPassword('admin')
      chai.expect(draw).to.have.been.calledTwice
      chai.expect(password).to.not.match(/^AAA/)
      chai
        .expect(User.utils.commonPassword({password, username: 'admin'}))
        .to.deep.equal({success: 1})
    })

    it('draws first admin passwords the rules accept', function () {
      for (var i = 0; i < 500; i++) {
        var password = randomPassword('admin')
        chai
          .expect(User.utils.commonPassword({password, username: 'admin'}))
          .to.deep.equal({success: 1})
      }
    })

    it('writes every change and is read back by another connection', function () {
      fs.writeJsonSync(manager._legacyFile, fixture.users)
      var users = manager.read()
      users[0].name = 'Renamed'
      manager.update(users)
      manager.close()
      chai.expect(manager.read()[0].name).to.equal('Renamed')
    })

    it('reads an http or protocol-relative Gravatar address as https', function () {
      var gravatar = Object.assign({}, fixture.users[0], {
        avatar: 'http://www.gravatar.com/avatar/abc.jpg?s=200',
      })
      var relative = Object.assign({}, fixture.users[0], {
        id: 3,
        username: 'relative-avatar',
        email: 'relative-avatar@example.test',
        avatar: '//www.gravatar.com/avatar/def.jpg?s=200',
      })
      var own = Object.assign({}, fixture.users[0], {
        id: 2,
        username: 'own-avatar',
        email: 'own-avatar@example.test',
        avatar: '/my/own/avatar.png',
      })
      fs.writeJsonSync(manager._legacyFile, [gravatar, own, relative])
      var read = manager.read()
      chai
        .expect(read[0].avatar)
        .to.equal('https://www.gravatar.com/avatar/abc.jpg?s=200')
      chai.expect(read[1].avatar).to.equal('/my/own/avatar.png')
      chai
        .expect(read[2].avatar)
        .to.equal('https://www.gravatar.com/avatar/def.jpg?s=200')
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

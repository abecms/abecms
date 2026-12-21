import fs from 'fs-extra'
import path from 'path'
import crypto from 'crypto'
import clc from 'cli-color'

import {config, coreUtils, User} from '../../cli/index.js'

let singleton = Symbol()
let singletonEnforcer = Symbol()

const LEGACY_DEFAULT_PASSWORD = 'Adm1n@test'

/**
 * A random password the password rules accept: 24 random characters
 * (base64url) can break them, with three repeated characters in a row for
 * instance, so another is drawn until one passes, as an account's password
 * must on creation.
 */
export function randomPassword(username) {
  for (var attempt = 0; attempt < 100; attempt++) {
    var password = crypto.randomBytes(18).toString('base64url') + 'Aa1!'
    if (User.utils.commonPassword({password, username}).success) return password
  }
  throw new Error('no random password passes the password rules')
}

/**
 * The first admin account, created when users.json does not exist yet. Its
 * password comes from the site config, or is random and printed once: the
 * old well-known default password is never used.
 */
function firstAdmin() {
  var admin = Object.assign({}, config.users.default)
  if (!admin.password || admin.password === LEGACY_DEFAULT_PASSWORD) {
    admin.password = randomPassword(admin.username)
    console.log(
      clc.yellow(
        `[ abe ] first admin created: username "${admin.username}", ` +
          `password "${admin.password}". Change it after your first login.`,
      ),
    )
  }
  return admin
}

// Columns kept outside the JSON document, for lookups and uniqueness.
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL,
    email TEXT,
    reset_token TEXT,
    data TEXT NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS users_username ON users (username);
  CREATE INDEX IF NOT EXISTS users_email ON users (email);
  CREATE INDEX IF NOT EXISTS users_reset_token ON users (reset_token);
  CREATE TABLE IF NOT EXISTS revoked_tokens (
    jti TEXT PRIMARY KEY,
    exp INTEGER NOT NULL
  );
`

function toUser(row) {
  const user = Object.assign(JSON.parse(row.data), {id: row.id})
  // avatars saved before the back office's CSP start with //www.gravatar.com:
  // http on an http page, which the policy (img-src https:) blocks
  if (typeof user.avatar === 'string')
    user.avatar = user.avatar.replace(
      /^(http:)?\/\/((www|secure)\.)?gravatar\.com\//,
      'https://www.gravatar.com/',
    )
  return user
}

/**
 * Users of the back office, stored in SQLite (node:sqlite). Every read goes
 * to the database, so several processes serving one site see the same
 * users. The first open imports a legacy users.json once.
 */
class Manager {
  constructor(enforcer) {
    if (enforcer != singletonEnforcer) throw 'Cannot construct Json singleton'

    // relative to the site root, unless absolute
    this._dbFile = path.resolve(
      config.root,
      config.users.database || 'data/users/users.sqlite',
    )
    this._legacyFile = path.join(config.root, config.users.path)
    this._db = null
  }

  static get instance() {
    if (!this[singleton]) {
      this[singleton] = new Manager(singletonEnforcer)
    }
    return this[singleton]
  }

  /**
   * Opens the store when the login is on. The server calls it at start, so
   * that a first start imports users.json or creates the first admin, and
   * prints its password, before anyone tries to log in.
   */
  open() {
    if (!this.isActive()) return false
    this.db()
    return true
  }

  db() {
    if (this._db != null) return this._db
    fs.mkdirSync(path.dirname(this._dbFile), {recursive: true})
    const db = coreUtils.shared.openWal(this._dbFile)
    db.exec(SCHEMA)
    try {
      fs.chmodSync(this._dbFile, 0o600)
    } catch {
      // not every file system has permissions
    }
    this._db = db

    try {
      this.seed(db)
    } catch (err) {
      // two instances started together on an empty store: the other one
      // seeded it first (the username is unique)
      if (this.count(db) === 0) throw err
    }
    return db
  }

  count(db) {
    return Number(db.prepare('SELECT COUNT(*) AS count FROM users').get().count)
  }

  // an empty store takes the users of the previous JSON file, or a first admin
  seed(db) {
    if (this.count(db) > 0) return
    if (coreUtils.file.exist(this._legacyFile)) {
      this.write(JSON.parse(fs.readFileSync(this._legacyFile, 'utf8')))
      fs.renameSync(this._legacyFile, this._legacyFile + '.migrated')
      console.log(
        clc.yellow('[ abe ]'),
        `users imported from ${this._legacyFile} into ${this._dbFile}`,
      )
    } else {
      var admin = User.operations.add(firstAdmin())
      if (!admin.user)
        throw new Error(admin.message || 'first admin not created')
      User.operations.activate(admin.user.id)
    }
  }

  close() {
    if (this._db != null) this._db.close()
    this._db = null
  }

  read() {
    if (!this.isActive()) return []
    return this.db()
      .prepare('SELECT id, data FROM users ORDER BY id')
      .all()
      .map(toUser)
  }

  // Replaces every user in one transaction.
  write(users) {
    const db = this.db()
    const insert = db.prepare(
      'INSERT INTO users (id, username, email, reset_token, data) VALUES (?, ?, ?, ?, ?)',
    )
    db.exec('BEGIN IMMEDIATE')
    try {
      db.exec('DELETE FROM users')
      users.forEach((user) => {
        insert.run(
          parseInt(user.id),
          String(user.username),
          user.email == null ? null : String(user.email),
          user.resetPasswordToken || null,
          JSON.stringify(user),
        )
      })
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }

  save() {
    if (this.isActive() && this._users != null) this.write(this._users)
  }

  get() {
    return this.read()
  }

  findById(id) {
    if (!this.isActive()) return false
    const row = this.db()
      .prepare('SELECT id, data FROM users WHERE id = ?')
      .get(parseInt(id))
    return row ? toUser(row) : false
  }

  findByEmail(email) {
    if (!this.isActive() || email == null) return false
    const row = this.db()
      .prepare('SELECT id, data FROM users WHERE email = ? ORDER BY id')
      .get(String(email))
    return row ? toUser(row) : false
  }

  findByResetPasswordToken(resetPasswordToken) {
    if (!this.isActive() || !resetPasswordToken) return false
    const row = this.db()
      .prepare('SELECT id, data FROM users WHERE reset_token = ?')
      .get(String(resetPasswordToken))
    return row ? toUser(row) : false
  }

  update(json) {
    if (this.isActive()) {
      this._users = json
      this.save()
      this._users = null
      return true
    }

    return false
  }

  /**
   * Revokes one token (logout) until it would have expired anyway.
   */
  revokeToken(jti, exp) {
    if (!this.isActive() || !jti) return
    const db = this.db()
    db.prepare('DELETE FROM revoked_tokens WHERE exp < ?').run(
      Math.floor(Date.now() / 1000),
    )
    db.prepare(
      'INSERT OR REPLACE INTO revoked_tokens (jti, exp) VALUES (?, ?)',
    ).run(String(jti), parseInt(exp) || 0)
  }

  isTokenRevoked(jti) {
    if (!this.isActive() || !jti) return false
    return (
      this.db()
        .prepare('SELECT 1 FROM revoked_tokens WHERE jti = ?')
        .get(String(jti)) != null
    )
  }

  isActive() {
    return config.users.enable
  }
}

export default Manager

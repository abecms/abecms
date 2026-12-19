// express-session store on the shared SQLite file, so that every server
// instance of the site sees the same sessions (CSRF identifier, flash
// messages).
import session from 'express-session'

import {coreUtils} from '../../cli/index.js'

const DAY = 24 * 60 * 60 * 1000
// expired sessions are deleted every PURGE_EVERY writes
const PURGE_EVERY = 100

export class SharedSessionStore extends session.Store {
  constructor({ttl = DAY} = {}) {
    super()
    this.ttl = ttl
    this.writes = 0
  }

  expires(sess) {
    const expires = sess?.cookie?.expires
    return expires ? new Date(expires).getTime() : Date.now() + this.ttl
  }

  run(cb, fn) {
    let result
    try {
      result = fn(coreUtils.shared.db())
    } catch (err) {
      return cb && cb(err)
    }
    if (cb) cb(null, result)
  }

  get(sid, cb) {
    this.run(cb, (db) => {
      const row = db
        .prepare('SELECT data FROM sessions WHERE sid = ? AND expires > ?')
        .get(sid, Date.now())
      return row ? JSON.parse(row.data) : null
    })
  }

  set(sid, sess, cb) {
    this.run(cb, (db) => {
      db.prepare(
        `INSERT INTO sessions (sid, data, expires) VALUES (?, ?, ?)
         ON CONFLICT (sid) DO UPDATE
           SET data = excluded.data, expires = excluded.expires`,
      ).run(sid, JSON.stringify(sess), this.expires(sess))
      if (++this.writes % PURGE_EVERY === 0) {
        db.prepare('DELETE FROM sessions WHERE expires <= ?').run(Date.now())
      }
    })
  }

  touch(sid, sess, cb) {
    this.run(cb, (db) => {
      db.prepare('UPDATE sessions SET expires = ? WHERE sid = ?').run(
        this.expires(sess),
        sid,
      )
    })
  }

  destroy(sid, cb) {
    this.run(cb, (db) => {
      db.prepare('DELETE FROM sessions WHERE sid = ?').run(sid)
    })
  }

  clear(cb) {
    this.run(cb, (db) => {
      db.exec('DELETE FROM sessions')
    })
  }

  length(cb) {
    this.run(cb, (db) => {
      return Number(
        db
          .prepare('SELECT COUNT(*) AS n FROM sessions WHERE expires > ?')
          .get(Date.now()).n,
      )
    })
  }
}

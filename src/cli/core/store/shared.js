// @ts-check
// State shared by every server instance of a site (several processes, or
// containers on one volume): sessions, login attempts, process locks, the
// activity log and the version of each cache. It is one SQLite file in WAL
// mode, so it needs a local file system; SQLite over NFS is not reliable.
import fs from 'fs'
import os from 'os'
import path from 'path'
import {DatabaseSync} from 'node:sqlite'

import {config} from '../../index.js'

/** @type {DatabaseSync | null} */
let database = null
/** @type {string | null} */
let databaseFile = null

const OWNER = `${os.hostname()}:${process.pid}`

export function file() {
  const shared = config.shared || {}
  return path.resolve(config.root, shared.database || 'data/abe/state.sqlite')
}

/** @returns {DatabaseSync} */
export function db() {
  const wanted = file()
  if (database != null && databaseFile === wanted) return database
  close()

  fs.mkdirSync(path.dirname(wanted), {recursive: true})
  const created = !fs.existsSync(wanted)
  database = openWal(wanted)
  databaseFile = wanted
  if (created) fs.chmodSync(wanted, 0o600)
  database.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      sid TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      expires INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_expires ON sessions (expires);
    CREATE TABLE IF NOT EXISTS rate_limits (
      key TEXT PRIMARY KEY,
      count INTEGER NOT NULL,
      reset INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS versions (
      name TEXT PRIMARY KEY,
      value INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS locks (
      name TEXT PRIMARY KEY,
      owner TEXT NOT NULL,
      expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      data TEXT NOT NULL
    );
  `)
  return database
}

/**
 * Open a SQLite file in WAL mode. Instances starting together on a new file
 * all try to switch it to WAL, and SQLite answers "database is locked" to
 * the losers without waiting: they try again shortly.
 * @param {string} file
 * @returns {DatabaseSync}
 */
export function openWal(file) {
  for (let attempt = 1; ; attempt++) {
    const db = new DatabaseSync(file)
    try {
      db.exec('PRAGMA busy_timeout = 5000')
      const row = db.prepare('PRAGMA journal_mode').get()
      if (row?.journal_mode !== 'wal') db.exec('PRAGMA journal_mode = WAL')
      return db
    } catch (err) {
      db.close()
      if (attempt >= 50 || !/locked|busy/i.test(String(err))) throw err
      sleep(20 + Math.random() * 80)
    }
  }
}

/** @param {number} ms */
function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

export function close() {
  if (database != null) database.close()
  database = null
  databaseFile = null
}

// --- cache versions --------------------------------------------------------

/**
 * Current version of a cache: it changes each time an instance changes
 * what the cache is built from.
 * @param {string} name
 * @returns {number}
 */
export function version(name) {
  const row = db()
    .prepare('SELECT value FROM versions WHERE name = ?')
    .get(name)
  return row ? Number(row.value) : 0
}

/**
 * Mark a cache as changed, for every instance.
 * @param {string} name
 * @returns {number} the new version
 */
export function bump(name) {
  const row = db()
    .prepare(
      `INSERT INTO versions (name, value) VALUES (?, 1)
       ON CONFLICT (name) DO UPDATE SET value = value + 1
       RETURNING value`,
    )
    .get(name)
  return Number(row?.value)
}

// --- rate limit ------------------------------------------------------------

/**
 * Count one hit on key in a fixed window.
 * @param {string} key
 * @param {number} duration window length, in ms
 * @param {number} [now]
 * @returns {{count: number, reset: number}}
 */
export function hit(key, duration, now = Date.now()) {
  const store = db()
  store.prepare('DELETE FROM rate_limits WHERE reset <= ?').run(now)
  const row = store
    .prepare(
      `INSERT INTO rate_limits (key, count, reset) VALUES (?, 1, ?)
       ON CONFLICT (key) DO UPDATE SET count = count + 1
       RETURNING count, reset`,
    )
    .get(key, now + duration)
  return {count: Number(row?.count), reset: Number(row?.reset)}
}

/** @param {string} key */
export function resetHits(key) {
  db().prepare('DELETE FROM rate_limits WHERE key = ?').run(key)
}

// --- locks -----------------------------------------------------------------

/**
 * Take a named lock, for ttl ms at most (a crashed owner cannot keep it).
 * @param {string} name
 * @param {number} ttl
 * @param {number} [now]
 * @returns {boolean} true when this process holds the lock
 */
export function lock(name, ttl, now = Date.now()) {
  const row = db()
    .prepare(
      `INSERT INTO locks (name, owner, expires) VALUES (?, ?, ?)
       ON CONFLICT (name) DO UPDATE
         SET owner = excluded.owner, expires = excluded.expires
         WHERE locks.expires <= ? OR locks.owner = excluded.owner
       RETURNING owner`,
    )
    .get(name, OWNER, now + ttl, now)
  return row?.owner === OWNER
}

/** @param {string} name */
export function unlock(name) {
  db()
    .prepare('DELETE FROM locks WHERE name = ? AND owner = ?')
    .run(name, OWNER)
}

/**
 * @param {string} name
 * @param {number} [now]
 */
export function isLocked(name, now = Date.now()) {
  return (
    db()
      .prepare('SELECT 1 FROM locks WHERE name = ? AND expires > ?')
      .get(name, now) != null
  )
}

// --- activity log ----------------------------------------------------------

/** @returns {object[]} oldest first */
export function activities() {
  return db()
    .prepare('SELECT data FROM activities ORDER BY id')
    .all()
    .map((row) => JSON.parse(String(row.data)))
}

/**
 * @param {object} activity
 * @param {number} keep number of entries kept
 */
export function addActivity(activity, keep) {
  const store = db()
  store
    .prepare('INSERT INTO activities (data) VALUES (?)')
    .run(JSON.stringify(activity))
  if (keep > 0) {
    store
      .prepare(
        `DELETE FROM activities WHERE id <= (
           SELECT id FROM activities ORDER BY id DESC LIMIT 1 OFFSET ?
         )`,
      )
      .run(keep)
  }
}

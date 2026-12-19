// @ts-check
import crypto from 'crypto'
import fse from 'fs-extra'
import path from 'path'

/**
 * Server secrets: the session/CSRF secret and the JWT secret of the users.
 *
 * Older releases shipped fixed defaults in config.json. A site that kept them
 * could have its sessions and users' tokens forged by anyone who read the
 * source, so they are treated as unset.
 *
 * Order of precedence for each secret:
 *   1. the environment (ABE_SESSION_SECRET, ABE_JWT_SECRET),
 *   2. the site config (abe.json: sessionSecret, users.secret),
 *   3. a random secret generated once and kept in <root>/.abe-secrets.json
 *      (mode 0600), so sessions and tokens survive restarts.
 */

export const SECRETS_FILE = '.abe-secrets.json'
const LEGACY_DEFAULTS = new Set(['ThIsIsAbE', 'GoNinjaGo'])
const MIN_LENGTH = 32

function usable(value) {
  return (
    typeof value === 'string' && value.length > 0 && !LEGACY_DEFAULTS.has(value)
  )
}

/**
 * @param {string} file
 * @returns {Record<string, string>}
 */
function readStore(file) {
  try {
    return fse.readJsonSync(file)
  } catch {
    return {}
  }
}

/**
 * Fill config.sessionSecret and config.users.secret.
 * @param  {Object} config  the abe config object (mutated)
 * @param  {Object} env     process.env by default
 * @return {Object}         {session, jwt}: where each secret came from
 */
export function ensureSecrets(config, env = process.env) {
  config.users = config.users || {}
  const file = path.join(config.root, SECRETS_FILE)
  const wanted = {
    session: {
      env: env.ABE_SESSION_SECRET,
      conf: config.sessionSecret,
      set: (v) => (config.sessionSecret = v),
    },
    jwt: {
      env: env.ABE_JWT_SECRET,
      conf: config.users.secret,
      set: (v) => (config.users.secret = v),
    },
  }

  const origin = {}
  /** @type {Record<string, string> | null} */
  let store = null
  let dirty = false
  for (const [name, s] of Object.entries(wanted)) {
    if (usable(s.env)) {
      s.set(s.env)
      origin[name] = 'env'
    } else if (usable(s.conf)) {
      s.set(s.conf)
      origin[name] = 'config'
    } else {
      const values = (store = store || readStore(file))
      if (!usable(values[name]) || values[name].length < MIN_LENGTH) {
        values[name] = crypto.randomBytes(48).toString('base64url')
        dirty = true
      }
      s.set(values[name])
      origin[name] = 'file'
    }
    if (origin[name] !== 'file' && s.conf && s.conf.length < MIN_LENGTH) {
      console.warn(
        `[abe] the ${name} secret is shorter than ${MIN_LENGTH} characters`,
      )
    }
  }

  if (dirty) {
    fse.writeJsonSync(file, store, {spaces: 2, mode: 0o600})
    fse.chmodSync(file, 0o600)
  }
  return origin
}

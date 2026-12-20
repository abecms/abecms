import crypto from 'crypto'
import owasp from 'owasp-password-strength-test'
import bcrypt from 'bcryptjs'
import Cookies from 'cookies'
import * as jwt from './jwt.js'

import {User, config, coreUtils} from '../../cli/index.js'

export function checkSameEmail(data) {
  var emailAlreadyUsed = false
  var bdd = User.manager.instance.get()
  for (var i = 0, len = bdd.length; i < len; i++) {
    var user = bdd[i]
    if (user.email === data.email && parseInt(user.id) !== parseInt(data.id)) {
      emailAlreadyUsed = true
    }
  }

  if (emailAlreadyUsed === true) {
    return {
      success: 0,
      message: 'Email adress already exist',
    }
  } else {
    return {
      success: 1,
    }
  }
}

export function getRole(data) {
  var roles = config.users.roles
  Array.prototype.forEach.call(roles, (role) => {
    if (role.name === data.role) {
      data.role = role
    }
  })

  return data
}

export function commonPassword(data) {
  var owaspConfig = config.users.owasp
  owasp.config(owaspConfig)
  var sameAsUser =
    typeof owaspConfig.sameAsUser !== 'undefined' &&
    owaspConfig.sameAsUser !== null
      ? owaspConfig.sameAsUser
      : true
  var mostCommon =
    typeof owaspConfig.mostCommon !== 'undefined' &&
    owaspConfig.mostCommon !== null
      ? owaspConfig.mostCommon
      : true
  var mostCommonPassword = config.users.mostCommonPassword
  var password = String(data.password ?? '')
  var username = String(data.username ?? '').toLowerCase()

  // owasp's own tests, then ours; ours are not added to owasp.tests, which is
  // shared by every call and would keep the usernames of the previous ones
  var res = owasp.test(password)
  var lower = password.toLowerCase()
  if (mostCommon && coreUtils.array.contains(mostCommonPassword, lower)) {
    res.errors.push('the password used is too common.')
  }
  if (sameAsUser && username !== '') {
    if (lower === username) {
      res.errors.push('username and password must be different.')
    } else if (lower === username.split('').reverse().join('')) {
      res.errors.push(
        'username and password must be different, not just inverted.',
      )
    }
  }

  if (
    typeof res.errors !== 'undefined' &&
    res.errors !== null &&
    res.errors.length > 0
  ) {
    var message = ''
    Array.prototype.forEach.call(res.errors, (error) => {
      message += error + '<br />'
    })
    return {
      success: 0,
      message: message,
    }
  } else {
    return {
      success: 1,
    }
  }
}

export function encryptPassword(numb, password) {
  var salt = bcrypt.genSaltSync(numb)
  return bcrypt.hashSync(password, salt)
}

export function getUserRoutes(workflow) {
  var routes = config.users.routes
  var userRoles = []
  Array.prototype.forEach.call(Object.keys(routes), (role) => {
    if (role === workflow) {
      userRoles = routes[role]
    }
  })

  return userRoles
}

export function findSync(id) {
  return User.manager.instance.findById(id) || null
}

export function find(id, done) {
  var bdd = User.manager.instance.get()
  for (var i = 0, len = bdd.length; i < len; i++) {
    var user = bdd[i]
    if (parseInt(user.id) === parseInt(id)) {
      return done(null, user)
    }
  }
  return done(null, null)
}

export function findByUsername(username, done) {
  var bdd = User.manager.instance.get()
  for (var i = 0, len = bdd.length; i < len; i++) {
    var user = bdd[i]
    if (user.username === username) {
      return done(null, user)
    }
  }
  return done(null, null)
}

export function findByEmail(email, done) {
  var user = User.manager.instance.findByEmail(email)

  if (user) {
    return done(null, user)
  }

  return done(null, null)
}

export function findByResetPasswordToken(resetPasswordToken, done) {
  var user =
    typeof resetPasswordToken === 'string' && resetPasswordToken !== ''
      ? User.manager.instance.findByResetPasswordToken(resetPasswordToken)
      : false

  if (user) {
    return done(null, user)
  }

  return done(null, null)
}

export function isValid(user, password) {
  if (user.actif === 1) {
    if (bcrypt.compareSync(password, user.password)) {
      return true
    }
  }
  return false
}

const TOKEN_COOKIE = 'x-access-token'
const TOKEN_LIFETIME_SECONDS = 7 * 24 * 3600

/**
 * Signed session token of a user (JWT, HS256, expires after 7 days).
 */
export function createToken(user) {
  return jwt.encode(
    {
      iss: user.id,
      exp: Math.floor(Date.now() / 1000) + TOKEN_LIFETIME_SECONDS,
      // revocation: one token (jti, on logout) or every token of the user
      // (ver, bumped on password, role or status changes)
      jti: crypto.randomBytes(16).toString('base64url'),
      ver: user.tokenVersion || 0,
      username: user.username,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    config.users.secret,
  )
}

/**
 * Verified payload of a token, or null when it is missing, forged or expired.
 */
export function verifyToken(token) {
  if (typeof token !== 'string' || token === '') return null
  try {
    return jwt.decode(token, config.users.secret)
  } catch {
    return null
  }
}

function tokenCookies(req, res) {
  return new Cookies(req, res, {secure: config.cookie.secure})
}

export function setTokenCookie(req, res, token) {
  tokenCookies(req, res).set(TOKEN_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: !!config.cookie.secure,
    maxAge: token ? TOKEN_LIFETIME_SECONDS * 1000 : undefined,
  })
}

export function clearTokenCookie(req, res) {
  tokenCookies(req, res).set(TOKEN_COOKIE, null)
}

/**
 * The token sent with a request: the session cookie, or for API clients an
 * `Authorization: Bearer` or `x-access-token` header. Never the query string
 * or the body, which end up in logs and Referer headers.
 */
export function getRequestToken(req, res) {
  return (
    getTokenFromCookies(req, res) ||
    getTokenFromAuthHeader(req, res) ||
    (req.headers && req.headers['x-access-token']) ||
    null
  )
}

/**
 * The active user a verified token belongs to, or null when the token was
 * revoked, the user is gone or deactivated, or the user's tokens were
 * invalidated since it was issued.
 */
export function userFromToken(decoded) {
  if (decoded == null || decoded.iss == null) return null
  var user = findSync(decoded.iss)
  if (!user || user.actif !== 1) return null
  if ((user.tokenVersion || 0) !== (decoded.ver || 0)) return null
  if (User.manager.instance.isTokenRevoked(decoded.jti)) return null
  return user
}

/**
 * Logs the request's token out: it is refused from now on, even if a copy
 * of it is still around.
 */
export function revokeRequestToken(req, res) {
  var decoded = verifyToken(getRequestToken(req, res))
  if (decoded && decoded.jti) {
    User.manager.instance.revokeToken(decoded.jti, decoded.exp)
  }
}

export function decodeUser(req, res) {
  return verifyToken(getRequestToken(req, res)) || {}
}

export function getTokenFromAuthHeader(req) {
  if (
    req.headers &&
    req.headers.authorization &&
    req.headers.authorization.split(' ')[0] === 'Bearer'
  ) {
    return req.headers.authorization.split(' ')[1]
  }
}

export function getTokenFromCookies(req, res) {
  return tokenCookies(req, res).get(TOKEN_COOKIE)
}

/**
 * Path used for access decisions: Express routes ignore case and repeated
 * slashes are kept as is, so both are normalised before any comparison. The
 * query string is never part of it.
 */
export function normalizeRoute(route) {
  var p = String(route || '/')
    .split('?')[0]
    .split('#')[0]
  try {
    p = decodeURIComponent(p)
  } catch {
    // keep the raw path when it is not valid percent-encoding
  }
  return p.replace(/\/{2,}/g, '/').toLowerCase()
}

// Routes of /abe that need no session: the login pages and the public API.
const PUBLIC_ABE_ROUTES = new Set([
  '/abe/users/login',
  '/abe/users/forgot',
  '/abe/users/reset',
  '/abe/rest/authenticate',
])

// What the login pages load from /abecms: their styles and the logos
const PUBLIC_ASSETS = ['/abecms/ui/ui.css', '/abecms/image/brand/']

export function isPublicAbeRoute(route) {
  var p = normalizeRoute(route).replace(/\/$/, '')
  // a single post (its published version) is public, not the list of posts
  if (PUBLIC_ABE_ROUTES.has(p) || p.startsWith('/abe/rest/post/')) return true
  // no dot segment: /abecms/image/brand/../../scripts would leave the folder
  if (/(^|\/)\.\.?(\/|$)/.test(p)) return false
  return PUBLIC_ASSETS.some((asset) =>
    asset.endsWith('/') ? p.startsWith(asset) : p === asset,
  )
}

/**
 * true for every route of the back office (anything that starts with /abe,
 * /abe itself included) except the public ones.
 */
export function isAbeRestrictedUrl(currentRoute) {
  var p = normalizeRoute(currentRoute)
  return p.startsWith('/abe') && !isPublicAbeRoute(p)
}

/**
 * Whether a role may open a route. The patterns of config.users.routes match
 * the whole path, case-insensitively.
 */
export function isUserAllowedOnRoute(workflow, currentRoute) {
  if (!config.users.enable) return true
  if (!isAbeRestrictedUrl(currentRoute)) return true

  var p = normalizeRoute(currentRoute)
  var routes = config.users.routes || {}
  if (workflow == null || !Array.isArray(routes[workflow])) return false

  return routes[workflow].some((route) => {
    try {
      return new RegExp(`^(?:${route})$`, 'i').test(p)
    } catch {
      return false
    }
  })
}

/**
 * Whether the user may manage other users (config.users.manage roles).
 */
export function canManageUsers(user) {
  var manage = config.users.manage || []
  return (
    user != null && user.role != null && manage.includes(user.role.workflow)
  )
}

export function getAll() {
  return User.manager.instance.get()
}

/**
 * What the back office may show of a user: never the password hash, the
 * token version or the saved searches.
 * @param {any} user
 */
export function publicUser(user) {
  return {
    id: user.id,
    username: user.username ?? '',
    name: user.name ?? '',
    email: user.email ?? '',
    role: user.role?.name ?? user.role ?? '',
    actif: parseInt(user.actif) === 1 ? 1 : 0,
  }
}

export function getUserWorkflow(status) {
  var flows = []

  function addFlow(flow, type, action) {
    type = type != null ? type : flow
    return {
      status: flow,
      url: `/abe/operations/${action}/${type}`,
    }
  }

  if (config.users.enable) {
    var found = null
    Array.prototype.forEach.call(config.users.workflow, (flow) => {
      if (found != null) {
        flows.push(addFlow(flow, flow, 'submit'))
        found = null
      }

      if (status == flow) {
        found = flow
        if (flow != 'draft' && flow != 'publish') {
          flows.push(addFlow('reject', flow, 'reject'))
        }
        if (flow == 'publish') {
          flows.push(addFlow('edit', 'draft', 'edit'))
        } else {
          flows.push(addFlow('save', flow, 'edit'))
        }
      }
    })
    if (found != null) {
      flows.push(addFlow('save', 'publish', 'submit'))
    }
  } else {
    flows = [
      addFlow('draft', 'draft', 'submit'),
      addFlow('publish', 'publish', 'submit'),
    ]
  }
  return flows
}

/**
 * Login rate limit, keyed on the client and the username, counted in the
 * shared store so that it holds across instances. Resolves to {remaining}
 * like the previous Redis limiter.
 */
export function loginLimitTry(key) {
  var limiterConfig = config.users.limiter || {}
  var duration = limiterConfig.duration || 15 * 60 * 1000
  var max = limiterConfig.max || 10
  var {count, reset} = coreUtils.shared.hit(`login:${key}`, duration)

  return Promise.resolve({
    total: max,
    // the attempt being checked counts once it is over the limit
    remaining: Math.max(0, max - count + 1),
    reset: reset,
  })
}

export function loginLimitKey(req) {
  var username = req.body && req.body.username ? String(req.body.username) : ''
  return `${req.ip}|${username.toLowerCase()}`
}

export function resetLoginLimit(key) {
  coreUtils.shared.resetHits(`login:${key}`)
}

/**
 * getGravatarImage("bessong@gmail.com", ".jpg?s=200")
 * @param  {[type]} email [description]
 * @param  {[type]} args  [description]
 * @return {[type]}       [description]
 */
export function getGravatarImage(email, args) {
  args = args || ''
  var BASE_URL = 'https://www.gravatar.com/avatar/'
  return (BASE_URL + coreUtils.text.md5(email) + args).trim()
}

function activityEnabled() {
  return config.users.enable && config.users.activity.active
}

/**
 * The back office activity log, oldest first, shared by every instance.
 * @return {Object[]}
 */
export function getActivity() {
  return activityEnabled() ? coreUtils.shared.activities() : []
}

/**
 * Append to the activity log, which keeps users.activity.history entries.
 * @param  {Object} activity
 * @return {Object[]} the log, oldest first
 */
export function addActivity(activity) {
  if (!activityEnabled()) return []
  coreUtils.shared.addActivity(activity, config.users.activity.history || 0)
  return coreUtils.shared.activities()
}

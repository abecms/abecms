import {doubleCsrf} from 'csrf-csrf'

import {config} from '../../cli/index.js'

const {invalidCsrfTokenError, generateCsrfToken, doubleCsrfProtection} =
  doubleCsrf({
    getSecret: () => config.sessionSecret,
    getSessionIdentifier: (req) => req.sessionID || req.session?.id || req.ip,
    cookieName: '_csrf',
    cookieOptions: {
      httpOnly: true,
      sameSite: 'strict',
      secure: config.cookie.secure,
      path: '/',
    },
    // csrf-csrf 4 reads the token through getCsrfTokenFromRequest; the
    // previous option name was silently ignored. Never from the query string.
    getCsrfTokenFromRequest: (req) =>
      req.headers['x-csrf-token'] || req.body?._csrf,
  })

function attachCsrfToken(req, res, next) {
  req.csrfToken = () => generateCsrfToken(req, res)

  if (req.path.toLowerCase().startsWith('/abe')) {
    const token = generateCsrfToken(req, res)
    res.locals._csrf = token
    res.locals.csrfToken = token
  }

  next()
}

export {invalidCsrfTokenError, doubleCsrfProtection, attachCsrfToken}

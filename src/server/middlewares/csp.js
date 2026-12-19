// Content Security Policy of the back office (/abe), on by default.
//
// Each request gets a nonce: back office templates write it on their
// <script> tags with {{cspNonce}}, so that only the scripts they declare run,
// not a script injected through a field. The nonce reaches every template,
// whether rendered by Express or compiled by a route, through
// AsyncLocalStorage.
//
// The editor shows the edited page in an iframe built with srcdoc, which
// inherits the policy of the editor page: the theme's own scripts must run
// there, so the editor pages get a policy that does not restrict scripts.
import crypto from 'crypto'
import {AsyncLocalStorage} from 'async_hooks'

import {config} from '../../cli/index.js'

const request = new AsyncLocalStorage()

// third-party hosts the back office pages load scripts, styles and fonts from
const CDN = [
  'https://cdn.jsdelivr.net',
  'https://cdnjs.cloudflare.com',
  'https://unpkg.com',
  'https://use.fontawesome.com',
]
const TWITTER = [
  'https://platform.twitter.com',
  'https://syndication.twitter.com',
]

// pages that show the edited page in a srcdoc iframe
const PREVIEW = [/^\/abe\/editor(\/|$)/, /^\/abe\/page\//]

/** The nonce of the current request, for the templates. */
export function cspNonce() {
  return request.getStore()?.nonce || ''
}

function extra(name) {
  const value = config.csp && config.csp[name]
  return Array.isArray(value) ? value : []
}

function origin(url) {
  try {
    return new URL(url).origin
  } catch {
    return null
  }
}

function serialize(directives) {
  return Object.entries(directives)
    .map(([name, values]) => [name, ...new Set(values)].join(' '))
    .join('; ')
}

export function backOfficePolicy(nonce) {
  const themes = origin(config.themes?.repository?.url)
  return serialize({
    'default-src': ["'self'"],
    'script-src': [
      "'self'",
      `'nonce-${nonce}'`,
      ...CDN,
      ...TWITTER,
      ...extra('scriptSrc'),
    ],
    'style-src': ["'self'", "'unsafe-inline'", ...CDN, ...extra('styleSrc')],
    'img-src': ["'self'", 'data:', 'blob:', 'https:', ...extra('imgSrc')],
    'font-src': ["'self'", 'data:', ...CDN, ...extra('fontSrc')],
    'connect-src': [
      "'self'",
      ...(themes ? [themes] : []),
      ...extra('connectSrc'),
    ],
    'frame-src': ["'self'", ...TWITTER, ...extra('childSrc')],
    'media-src': ["'self'", ...extra('mediaSrc')],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'self'", ...extra('frameAncestors')],
  })
}

// scripts, styles and requests stay free for the theme in the preview
export function previewPolicy() {
  return serialize({
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'frame-ancestors': ["'self'", ...extra('frameAncestors')],
  })
}

export default function csp(req, res, next) {
  const nonce = crypto.randomBytes(16).toString('base64url')
  res.locals.cspNonce = nonce
  if (req.path.startsWith('/abe') && config.csp?.enable !== false) {
    const preview = PREVIEW.some((pattern) => pattern.test(req.path))
    res.setHeader(
      'Content-Security-Policy',
      preview ? previewPolicy() : backOfficePolicy(nonce),
    )
  }
  request.run({nonce}, next)
}

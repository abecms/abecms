// @ts-check
import crypto from 'crypto'

// Minimal JSON Web Tokens for the back office: HS256 only, which is all
// AbeCMS issues, so no other algorithm (and no "none") is ever accepted.

const HEADER = Buffer.from(JSON.stringify({typ: 'JWT', alg: 'HS256'})).toString(
  'base64url',
)

function sign(data, secret) {
  return crypto.createHmac('sha256', secret).update(data).digest('base64url')
}

/**
 * Signs a payload. `exp` and `iat`, when present, are in seconds.
 */
export function encode(payload, secret) {
  if (!secret) throw new Error('JWT secret is missing')
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const data = `${HEADER}.${body}`
  return `${data}.${sign(data, secret)}`
}

/**
 * Verified payload of a token. Throws when the token is malformed, signed
 * with another key or algorithm, expired, or not valid yet.
 */
export function decode(token, secret, now = Date.now()) {
  if (!secret) throw new Error('JWT secret is missing')
  const parts = String(token).split('.')
  if (parts.length !== 3) throw new Error('malformed token')
  const [header, body, signature] = parts

  const expected = Buffer.from(sign(`${header}.${body}`, secret))
  const given = Buffer.from(signature)
  if (
    expected.length !== given.length ||
    !crypto.timingSafeEqual(expected, given)
  ) {
    throw new Error('invalid signature')
  }
  const head = JSON.parse(Buffer.from(header, 'base64url').toString('utf8'))
  if (head.alg !== 'HS256') throw new Error('unexpected algorithm')

  const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
  const seconds = Math.floor(now / 1000)
  if (typeof payload.exp === 'number' && seconds >= payload.exp) {
    throw new Error('token expired')
  }
  if (typeof payload.nbf === 'number' && seconds < payload.nbf) {
    throw new Error('token not active yet')
  }
  return payload
}

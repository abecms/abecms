// @ts-check
import path from 'path'

/**
 * Resolve a path coming from a request inside a base directory.
 * Returns the absolute path, or null when it would leave the base directory
 * (`..`, absolute paths, NUL bytes, invalid percent-encoding).
 *
 * @param  {String} base      trusted directory
 * @param  {String} untrusted path from the request (may be URL-encoded)
 * @param  {Object} options   {decode: decode percent-encoding first}
 */
export function resolveInside(base, untrusted, {decode = false} = {}) {
  if (typeof untrusted !== 'string') return null
  let rel = untrusted
  if (decode) {
    try {
      rel = decodeURIComponent(rel)
    } catch {
      return null
    }
  }
  if (rel.includes('\0')) return null
  const root = path.resolve(base)
  const target = path.resolve(root, '.' + path.sep + rel)
  if (target !== root && !target.startsWith(root + path.sep)) return null
  return target
}

/**
 * A single file or folder name, without any directory part.
 */
export function isSafeName(name, pattern = /^[A-Za-z0-9][A-Za-z0-9._-]*$/) {
  return typeof name === 'string' && pattern.test(name) && !name.includes('..')
}

// @ts-check
/**
 * Safe property paths, used instead of eval() to read and write JSON values
 * from keys written in templates (`a.b`, `a[0].b`, `a["b"]`, `.b`).
 *
 * resolve() and assign() behave like the JavaScript expressions they replace:
 * reading through null or undefined throws a TypeError, so callers keep their
 * try/catch fallbacks. Prototype keys are refused, so a key can never reach
 * Object.prototype.
 *
 * Dependency-free on purpose: the editor front end imports it too.
 */

const FORBIDDEN = new Set(['__proto__', 'prototype', 'constructor'])
const SEGMENT = /\[\s*(?:(\d+)|"([^"]*)"|'([^']*)')\s*\]|\.?([^.[\]]+)|(\S)/g

/**
 * Split a path into its keys.
 * @param  {String|Array} path  `a.b[0]["c"]` or an array of keys
 * @return {Array<String>}
 */
export function parse(path) {
  if (Array.isArray(path)) return path.map(String)
  const keys = []
  const str = path == null ? '' : String(path)
  SEGMENT.lastIndex = 0
  let m
  while ((m = SEGMENT.exec(str)) !== null) {
    if (m[5] != null) throw new SyntaxError(`Invalid property path: ${str}`)
    const key =
      m[1] != null ? m[1] : m[2] != null ? m[2] : m[3] != null ? m[3] : m[4]
    keys.push(key.trim())
  }
  return keys
}

function check(key) {
  if (FORBIDDEN.has(key)) throw new TypeError(`Forbidden property: ${key}`)
}

/**
 * Read obj at path. Throws a TypeError when an intermediate value is null or
 * undefined, as `obj.a.b` would. An empty path returns obj.
 */
export function resolve(obj, path) {
  let current = obj
  for (const key of parse(path)) {
    check(key)
    if (current == null) {
      throw new TypeError(
        `Cannot read properties of ${current} (reading '${key}')`,
      )
    }
    current = current[key]
  }
  return current
}

/**
 * Read obj at path, or return fallback when the path does not exist.
 */
export function get(obj, path, fallback) {
  try {
    const value = resolve(obj, path)
    return value === undefined ? fallback : value
  } catch {
    return fallback
  }
}

/**
 * Write value at path. Throws a TypeError when the parent of the last key is
 * null or undefined, as `obj.a.b = value` would.
 */
export function assign(obj, path, value) {
  const keys = parse(path)
  if (keys.length === 0) throw new TypeError('Empty property path')
  const last = /** @type {string|number} */ (keys.pop())
  check(last)
  const parent = resolve(obj, keys)
  if (parent == null) {
    throw new TypeError(
      `Cannot set properties of ${parent} (setting '${last}')`,
    )
  }
  parent[last] = value
  return value
}

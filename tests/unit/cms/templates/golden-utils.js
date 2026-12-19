// Shared helpers for the golden tests of the template preparation (astPrepare).
// This module declares no test; mocha loads it harmlessly.
import fs from 'fs'
import path from 'path'

import {Page} from '../../../../src/cli/index.js'

export const GOLDEN_DIR = path.join(
  import.meta.dirname,
  '..',
  '..',
  'fixtures',
  'golden',
)
export const MODES = ['html', 'editor']

const data = JSON.parse(
  fs.readFileSync(path.join(GOLDEN_DIR, 'data.json'), 'utf8'),
)

export function readTemplate(file) {
  return fs.readFileSync(path.join(GOLDEN_DIR, 'templates', file), 'utf8')
}

export function readExpected(file, mode) {
  return fs.readFileSync(
    path.join(
      GOLDEN_DIR,
      'expected',
      `${path.basename(file, '.html')}.${mode}.html`,
    ),
    'utf8',
  )
}

/**
 * Render a golden template through Page in the given mode.
 * The JSON is deep-copied because hooks and helpers may mutate it.
 */
export function renderGolden(file, mode) {
  try {
    const json = JSON.parse(JSON.stringify(data))
    return new Page(readTemplate(file), json, mode === 'html').html
  } catch (e) {
    return `!! ${e.name}: ${e.message.split('\n')[0]}`
  }
}

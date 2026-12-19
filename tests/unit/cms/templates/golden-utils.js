// Shared helpers for the golden tests of the template preparation pipeline.
// This module declares no test; mocha loads it harmlessly.
import fs from 'fs'
import path from 'path'

import {Page, config, cmsData} from '../../../../src/cli'

export const GOLDEN_DIR = path.join(__dirname, '..', '..', 'fixtures', 'golden')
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
 * Render a golden template through Page with the given engine and mode.
 * The JSON is deep-copied because hooks and helpers may mutate it.
 */
export function renderGolden(file, mode, engine) {
  const previous = config.templateEngine
  config.templateEngine = engine
  // The regex pipeline shares global (/g) RegExp objects whose lastIndex
  // survives between calls: a test that runs exec() once leaves them
  // mid-string and the next page silently misses its {{#each}} blocks.
  // Reset them so the comparison does not depend on test order.
  Object.values(cmsData.regex).forEach((value) => {
    if (value instanceof RegExp) value.lastIndex = 0
  })
  try {
    const json = JSON.parse(JSON.stringify(data))
    return new Page(readTemplate(file), json, mode === 'html').html
  } catch (e) {
    return `!! ${e.name}: ${e.message.split('\n')[0]}`
  } finally {
    config.templateEngine = previous
  }
}

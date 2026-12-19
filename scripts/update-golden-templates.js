/**
 * Regenerates the golden outputs of the template preparation pipeline.
 *
 * Each template of tests/unit/fixtures/golden/templates is rendered through
 * `Page` in both modes (published HTML and editor) with the shared JSON of
 * tests/unit/fixtures/golden/data.json, using the engine named on the command
 * line (default: ast). The outputs are written to
 * tests/unit/fixtures/golden/expected/<name>.<mode>.html.
 *
 * Usage:
 *   node -r @babel/register -r ./tests/babel-setup.js scripts/update-golden-templates.js [ast|regex]
 */
import fs from 'fs'
import path from 'path'

import {
  renderGolden,
  GOLDEN_DIR,
  MODES,
} from '../tests/unit/cms/templates/golden-utils'

const engine = process.argv[2] || 'ast'
const outDir = path.join(GOLDEN_DIR, 'expected')
fs.mkdirSync(outDir, {recursive: true})

const templates = fs
  .readdirSync(path.join(GOLDEN_DIR, 'templates'))
  .filter((f) => f.endsWith('.html'))

let written = 0
for (const file of templates) {
  for (const mode of MODES) {
    const html = renderGolden(file, mode, engine)
    fs.writeFileSync(
      path.join(outDir, `${path.basename(file, '.html')}.${mode}.html`),
      html,
    )
    written++
  }
}
console.log(
  `${written} golden outputs written with the ${engine} engine to ${outDir}`,
)

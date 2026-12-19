import chai from 'chai'
import path from 'path'
import {coreUtils} from '../../src/cli/index.js'
import fse from 'fs-extra'
import {config} from '../../src/cli/index.js'
config.set({root: path.join(import.meta.dirname, 'fixtures')})

describe('Url', function () {
  var urls = fse.readJsonSync(
    path.join(import.meta.dirname, 'fixtures', 'string', 'urls.json'),
    'utf8',
  )

  /**
   * getAbeImport
   *
   */
  it('configuration file', function () {
    for (var key in urls) {
      chai.assert.equal(
        coreUtils.slug.clean(key),
        urls[key] + config.files.templates.extension,
        key + 'slugified url did not match',
      )
    }
  })
})

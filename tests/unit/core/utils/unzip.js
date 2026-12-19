import chai from 'chai'
import fs from 'fs'
import os from 'os'
import path from 'path'
import * as unzip from '../../../../src/cli/core/utils/unzip.js'
var fixtures = path.join(import.meta.dirname, '../../fixtures/zip')

describe('coreUtils.unzip', function () {
  var dir
  beforeEach(function () {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'abe-unzip-'))
  })
  afterEach(function () {
    fs.rmSync(dir, {recursive: true, force: true})
  })

  it('extracts files and folders', async function () {
    await unzip.extract(path.join(fixtures, 'ok.zip'), dir)
    chai
      .expect(fs.readFileSync(path.join(dir, 'theme/a/b.html'), 'utf8'))
      .to.equal('<p>b</p>')
    chai
      .expect(fs.existsSync(path.join(dir, 'theme/theme.json')))
      .to.equal(true)
  })

  it('refuses entries outside the folder', async function () {
    var error = await unzip
      .extract(path.join(fixtures, 'slip.zip'), dir)
      .catch((e) => e)
    chai.expect(error).to.be.an('error')
    chai.expect(fs.existsSync(path.join(dir, '../evil.txt'))).to.equal(false)
  })

  it('refuses symbolic links', async function () {
    var error = await unzip
      .extract(path.join(fixtures, 'link.zip'), dir)
      .catch((e) => e)
    chai.expect(error).to.be.an('error')
    chai.expect(fs.existsSync(path.join(dir, 'theme/link'))).to.equal(false)
  })

  it('refuses archives above the limits', async function () {
    var error = await unzip
      .extract(path.join(fixtures, 'ok.zip'), dir, {maxEntries: 1})
      .catch((e) => e)
    chai.expect(error).to.be.an('error')
  })
})

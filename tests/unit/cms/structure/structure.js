import chai from 'chai'
import fs from 'fs'
import os from 'os'
import path from 'path'
import sinonChai from 'sinon-chai'
chai.use(sinonChai)
import sinon from 'sinon'
import {cmsStructure, coreUtils, config} from '../../../../src/cli/index.js'

config.set({root: path.join(process.cwd(), 'tests', 'unit', 'fixtures')})

describe('cmsStructure', function () {
  var folderPath = '/my/folder/path'

  /**
   * cmsStructure.structure.editStructure
   *
   */
  it('cmsStructure.structure.editStructure()', function () {
    this.sinon = sinon.sandbox
    var stub = sinon.stub(coreUtils.file, 'removeFolder')
    stub.returns('')
    var result = cmsStructure.structure.editStructure('remove', folderPath)
    chai.expect(result).to.not.be.undefined
    chai.expect(result).to.equal(folderPath)
    sinon.assert.calledOnce(coreUtils.file.removeFolder)
    coreUtils.file.removeFolder.restore()
  })

  it('cmsStructure.structure.folders() lists the folders as a sorted tree', function () {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'abe-structure-'))
    try {
      fs.mkdirSync(path.join(dir, 'fr', 'news'), {recursive: true})
      fs.mkdirSync(path.join(dir, 'en'))
      fs.mkdirSync(path.join(dir, '.git'))
      fs.writeFileSync(path.join(dir, 'fr', 'void'), '')
      chai.expect(cmsStructure.structure.folders(dir)).to.deep.equal([
        {name: 'en', children: []},
        {name: 'fr', children: [{name: 'news', children: []}]},
      ])
      chai
        .expect(cmsStructure.structure.folders(path.join(dir, 'missing')))
        .to.deep.equal([])
    } finally {
      fs.rmSync(dir, {recursive: true, force: true})
    }
  })
})

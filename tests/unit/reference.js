import chai from 'chai'
import path from 'path'
import {config} from '../../src/cli/index.js'
config.set({root: path.join(import.meta.dirname, 'fixtures')})

import {cmsReference} from '../../src/cli/index.js'
var jsonPath = 'test.json'

describe('cmsReference', function () {
  it('cmsReference.reference.getFiles()', function () {
    var json = cmsReference.reference.getFiles()
    chai.expect(json).to.be.an('object')
    chai.expect(json[jsonPath].ref1).to.equal('ref1')
  })

  it('cmsReference.reference.saveFile()', function () {
    var json = cmsReference.reference.getFiles()
    var ref1 = json[jsonPath]['ref1']
    cmsReference.reference.saveFile(jsonPath, json[jsonPath])
    chai.expect(json[jsonPath]['ref1']).to.equal('ref1')
  })
})

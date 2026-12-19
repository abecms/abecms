import chai from 'chai'
import path from 'path'
import fse from 'fs-extra'
import {config} from '../../../../src/cli/index.js'
config.set({root: path.join(process.cwd(), 'tests', 'unit', 'fixtures')})

import {Manager} from '../../../../src/cli/index.js'
import {cmsData} from '../../../../src/cli/index.js'
describe('Sort', function () {
  before(async () => {
    await Manager.instance.init()
  })

  it('cmsData.sort.byDateAsc', function () {
    var list = Manager.instance.getList()
    list.sort(cmsData.sort.byDateAsc)
    chai.expect(list[0].name).to.contain('homepage-1')
  })

  it('cmsData.sort.byDateDesc', function () {
    var list = Manager.instance.getList()
    list.sort(cmsData.sort.byDateDesc)
    chai.expect(list[0].name).to.contain('article')
  })
})

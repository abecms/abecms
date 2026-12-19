import chai from 'chai'
import path from 'path'
import fse from 'fs-extra'
import {config} from '../../../../src/cli/index.js'
config.set({root: path.join(process.cwd(), 'tests', 'unit', '/fixtures/')})

import {cmsData} from '../../../../src/cli/index.js'
import {Manager} from '../../../../src/cli/index.js'
describe('Meta', function () {
  /**
   * cmsData.meta.add
   *
   */
  it('cmsData.metas.add()', function () {
    var json = {abe_meta: {link: 'article.html'}}
    cmsData.metas.add(json, 'draft')
    chai.expect(json.abe_meta.updatedDate).to.not.be.undefined
  })

  /**
   * cmsData.meta.create
   *
   */
  it('cmsData.metas.create()', function () {
    var json = cmsData.metas.create({}, 'draft', 'test.html')
    chai.expect(json.abe_meta.link).to.not.be.undefined
  })
})

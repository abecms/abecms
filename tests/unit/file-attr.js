import chai from 'chai'
import path from 'path'
import {config} from '../../src/cli/index.js'
config.set({root: path.join(import.meta.dirname, 'fixtures')})

import {cmsData} from '../../src/cli/index.js'
import {Manager} from '../../src/cli/index.js'
import fse from 'fs-extra'
describe('fileAttr', function () {
  let fixture
  before(async () => {
    await Manager.instance.init()
    Manager.instance._whereKeys = ['title', 'priority', 'abe_meta', 'articles']
    await Manager.instance.updateList()

    fixture = {
      jsonDraft: fse.readJsonSync(
        import.meta.dirname +
          '/fixtures/data/article-1-abe-d20160919T125255138Z.json',
      ),
    }
  })

  /**
   * cmsData.fileAttr.test
   *
   */
  it('cmsData.fileAttr.test()', function () {
    var bool = cmsData.fileAttr.test(fixture.jsonDraft.abe_meta.latest.abeUrl)
    chai.expect(bool).to.be.true
    bool = cmsData.fileAttr.test(fixture.jsonDraft.abe_meta.link)
    chai.expect(bool).to.be.false
  })

  /**
   * cmsData.fileAttr.delete
   *
   */
  it('cmsData.fileAttr.delete()', function () {
    var str = cmsData.fileAttr.delete(fixture.jsonDraft.abe_meta.latest.abeUrl)
    var bool = cmsData.fileAttr.test(str)
    chai.expect(bool).to.be.false
  })
})

import chai from 'chai'
import sinonChai from 'sinon-chai'
var expect = chai.expect
chai.use(sinonChai)
import sinon from 'sinon'
import path from 'path'
import fse from 'fs-extra'
import {config} from '../../../../src/cli/index.js'
config.set({root: path.join(process.cwd(), 'tests', 'unit', 'fixtures')})

import {abeExtend} from '../../../../src/cli/index.js'
import {cmsData} from '../../../../src/cli/index.js'
import {Manager} from '../../../../src/cli/index.js'
import {coreUtils} from '../../../../src/cli/index.js'
import {cmsOperations} from '../../../../src/cli/index.js'
import {cmsTemplates} from '../../../../src/cli/index.js'
import {Page} from '../../../../src/cli/index.js'
describe('cmsOperations', function () {
  let fixture
  before(async () => {
    await Manager.instance.init()
    Manager.instance._whereKeys = ['title', 'priority', 'abe_meta', 'articles']
    await Manager.instance.updateList()

    fixture = {
      htmlArticle: fse.readFileSync(
        path.join(
          process.cwd(),
          'tests',
          'unit',
          'fixtures',
          'themes',
          'default',
          'templates',
          'article.html',
        ),
        'utf8',
      ),
      jsonArticle: fse.readJsonSync(
        path.join(
          process.cwd(),
          'tests',
          'unit',
          'fixtures',
          'files',
          'article-2.json',
        ),
      ),
      jsonHomepage: fse.readJsonSync(
        path.join(
          process.cwd(),
          'tests',
          'unit',
          'fixtures',
          'data',
          'homepage-1.json',
        ),
      ),
    }
  })

  it('cmsOperations.remove.removeRevision()', async () => {
    sinon.stub(fse, 'remove').callsFake(() => {
      return null
    })
    sinon.stub(coreUtils.file, 'exist').callsFake(() => {
      return null
    })

    var res = await cmsOperations.remove.removeRevision('test.html')
    chai.expect(res).to.be.equal(undefined)

    sinon.restore()
  })

  it('cmsOperations.remove.remove()', async () => {
    sinon.stub(abeExtend.hooks.instance, 'trigger').callsFake((str, obj) => {
      return (str, obj)
    })
    sinon.stub(cmsOperations.remove, 'removeRevision').callsFake(() => {
      return null
    })
    sinon.stub(cmsOperations.remove, 'removePost').callsFake(() => {
      return null
    })
    sinon.stub(cmsData.revision, 'getVersions').callsFake(() => {
      return []
    })
    sinon.stub(Manager.instance, 'removePostFromList').callsFake(() => {
      return null
    })

    var res = await cmsOperations.remove.remove('test.html')
    chai.expect(res).to.be.equal(undefined)

    sinon.restore()
  })
})

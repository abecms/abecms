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

  it('cmsOperations.create()', function (done) {
    sinon
      .stub(abeExtend.hooks.instance, 'trigger')
      .callsFake((str, obj, body, json) => {
        return (str, obj)
      })
    sinon.stub(coreUtils.slug, 'clean').callsFake((p) => {
      return p
    })
    sinon.stub(Manager.instance, 'postExist').callsFake((p) => {
      return false
    })
    sinon.stub(cmsData.metas, 'create').callsFake((json, template, postUrl) => {
      return json
    })
    sinon.stub(cmsTemplates.template, 'getTemplate').callsFake(() => {
      return fixture.htmlArticle
    })
    sinon
      .stub(cmsData.values, 'removeDuplicate')
      .callsFake((templateText, json) => {
        return json
      })
    sinon.stub(cmsOperations.post, 'draft').callsFake(() => {
      return Promise.resolve({
        json: JSON.parse(JSON.stringify(fixture.jsonArticle)),
      })
    })

    cmsOperations
      .create(
        'article',
        '/article-2.html',
        JSON.parse(JSON.stringify(fixture.jsonArticle)),
      )
      .then(
        function (resSave) {
          var json = path.join(
            Manager.instance.pathData,
            resSave.abe_meta.latest.abeUrl.replace('.html', '.json'),
          )

          abeExtend.hooks.instance.trigger.restore()
          coreUtils.slug.clean.restore()
          Manager.instance.postExist.restore()
          cmsData.metas.create.restore()
          cmsTemplates.template.getTemplate.restore()
          cmsData.values.removeDuplicate.restore()
          cmsOperations.post.draft.restore()
          sinon.restore()

          done()
        }.bind(this),
      )
  })
})

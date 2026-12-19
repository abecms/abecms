import chai from 'chai'
import path from 'path'
import {config} from '../../src/cli/index.js'
config.set({root: path.join(import.meta.dirname, 'fixtures')})

import {Page} from '../../src/cli/index.js'
import {Manager} from '../../src/cli/index.js'
import {cmsData} from '../../src/cli/index.js'
import fse from 'fs-extra'
describe('Cms', function () {
  let fixture
  before(async () => {
    await Manager.instance.init()
    Manager.instance._whereKeys = ['title', 'priority', 'abe_meta', 'articles']
    await Manager.instance.updateList()

    fixture = {
      templateArticleRequired: fse.readFileSync(
        path.join(
          import.meta.dirname,
          'fixtures/themes/default/templates/article-required.html',
        ),
        'utf8',
      ),
      templateArticle: fse.readFileSync(
        path.join(
          import.meta.dirname,
          'fixtures/themes/default/templates/article.html',
        ),
        'utf8',
      ),
      jsonArticle: fse.readJsonSync(
        path.join(import.meta.dirname, '/fixtures/files/article-4.json'),
      ),
    }
  })

  /**
   * new Page()
   *
   */
  it('new Page()', function () {
    var page = new Page(fixture.templateArticle, fixture.jsonArticle, true)
    chai.expect(page.html).to.not.be.undefined
  })

  /**
   * cmsData.utils.getPercentOfRequiredTagsFilled()
   *
   */
  it('cmsData.utils.getPercentOfRequiredTagsFilled()', function () {
    var percent = cmsData.utils.getPercentOfRequiredTagsFilled(
      fixture.templateArticleRequired,
      fixture.jsonArticle,
    )
    chai.expect(percent).to.equal(100)
  })
})

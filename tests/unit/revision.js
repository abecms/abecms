import {EventEmitter} from 'events'
import chai from 'chai'
import path from 'path'
import {config} from '../../src/cli/index.js'
config.set({root: path.join(import.meta.dirname, 'fixtures')})

import {cmsData} from '../../src/cli/index.js'
import {Manager} from '../../src/cli/index.js'
import fse from 'fs-extra'
EventEmitter.defaultMaxListeners = Infinity

describe('Revision', function () {
  before(function (done) {
    Manager.instance.init().then(
      function () {
        this.fixture = {
          tag: fse.readFileSync(
            path.join(
              import.meta.dirname,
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
              import.meta.dirname,
              'fixtures',
              'data',
              'article-1.json',
            ),
          ),
          jsonHomepage: fse.readJsonSync(
            path.join(
              import.meta.dirname,
              'fixtures',
              'data',
              'homepage-1.json',
            ),
          ),
        }
        done()
      }.bind(this),
    )
  })

  /**
   * cmsData.revision.getVersions
   *
   */
  it('cmsData.revision.getVersions()', function () {
    var versions = cmsData.revision.getVersions('article-1.html')
    chai.expect(versions[0].name).to.be.equal('article-1.json')
  })

  /**
   * cmsData.revision.getDocumentRevision
   *
   */
  it('cmsData.revision.getDocumentRevision()', function () {
    var version = cmsData.revision.getDocumentRevision('article-1.html')
    chai.expect(version.name).to.be.equal('article-1.json')
  })

  /**
   * cmsData.revision.getStatusAndDateToFileName
   *
   */
  it('cmsData.revision.getStatusAndDateToFileName()', function () {
    var date = cmsData.revision.getStatusAndDateToFileName(
      '20160919T125255138Z',
    )
    chai.expect(date).to.be.equal('2016-09-19T12:52:55.138Z')
  })

  /**
   * cmsData.revision.removeStatusAndDateFromFileName
   *
   */
  it('cmsData.revision.removeStatusAndDateFromFileName()', function () {
    var date = cmsData.revision.removeStatusAndDateFromFileName(
      '2016-09-19T12:52:55.138Z',
    )
    chai.expect(date).to.be.equal('20160919T125255138Z')
  })
})

import chai from 'chai'
import sinonChai from 'sinon-chai'
var expect = chai.expect
chai.use(sinonChai)
import sinon from 'sinon'
import path from 'path'
import fse from 'fs-extra'
import {config} from '../../../../src/cli/index.js'
config.set({root: path.join(process.cwd(), 'tests', 'unit', 'fixtures')})

import {cmsData} from '../../../../src/cli/index.js'
describe('Attr', function () {
  /**
   *
   *
   */
  it('new attr', function () {
    var attr = new cmsData.attr(
      'article-mon-abe-abe-d20160920T125255138Z.shtml',
    )
    chai.expect(attr.str).to.not.be.undefined
    chai.expect(attr.val.s).to.not.be.undefined
    chai.expect(attr.val.s).to.be.equal('d')
  })

  /**
   *
   *
   */
  it('attr.remove', function () {
    var attr = new cmsData.attr('article-abe-d20160920T125255138Z.html')
    var filename = attr.remove()
    chai.expect(filename).to.be.equal('article.html')
  })

  /**
   *
   *
   */
  it('attr.getExtension', function () {
    var attr = new cmsData.attr('article-abe-d20160920T125255138Z.html')
    var extension = attr.getExtension()
    chai.expect(extension).to.be.equal('html')
  })

  /**
   *
   *
   */
  it('attr.insert', function () {
    var attr = new cmsData.attr('article-abe-d20160920T125255138Z.html')
    var extension = attr.insert('test')
    chai.expect(extension).to.be.equal('article-abe-test.html')
  })
})

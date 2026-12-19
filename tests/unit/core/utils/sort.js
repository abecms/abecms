import chai from 'chai'
import path from 'path'
import fse from 'fs-extra'
import {config} from '../../../../src/cli/index.js'
config.set({root: path.join(process.cwd(), 'tests', 'unit', 'fixtures')})

import {Manager} from '../../../../src/cli/index.js'
import {coreUtils} from '../../../../src/cli/index.js'
describe('Sort', function () {
  before(function (done) {
    Manager.instance.init().then(
      function () {
        done()
      }.bind(this),
    )
  })

  /**
   * coreUtils.sort.shuffle
   *
   */
  it('coreUtils.sort.shuffle', function () {
    var list = Manager.instance.getList()
    var shuffled = coreUtils.sort.shuffle(list)
    chai
      .expect(shuffled[0].name)
      .to.be.oneOf(['article-2.json', 'article-1.json', 'homepage-1.json'])
  })

  it('coreUtils.sort.predicatBy 1', function () {
    var list = Manager.instance.getList()
    list.sort(coreUtils.sort.predicatBy('name', 1))
    chai.expect(list[0].name).to.equal('article-1.json')
  })

  it('coreUtils.sort.predicatBy 2', function () {
    var list = Manager.instance.getList()
    list.sort(coreUtils.sort.predicatBy('abe_meta.template', -1))
    chai.expect(list[0].abe_meta.template).to.equal('homepage')
  })
})

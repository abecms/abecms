import chai from 'chai'
import path from 'path'
import {config} from '../../src/cli/index.js'
config.set({root: path.join(import.meta.dirname, 'fixtures')})

import locale from '../../src/server/helpers/abe-locale.js'

describe('locale', function () {
  /**
   * locale
   *
   */
  it('locale', function () {
    chai.expect(locale).to.have.property('word')
    chai.expect(locale.word).to.be.a('string')
    chai.expect(locale.word).to.equal('a word')
  })
})

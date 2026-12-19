var chai = require('chai')
var path = require('path')

var safePath = require('../../../../src/cli/core/utils/safePath')

describe('safePath', function () {
  var base = path.resolve('/srv/site/public')

  it('safePath.resolveInside() keeps paths inside the base', function () {
    chai
      .expect(safePath.resolveInside(base, 'index.html'))
      .to.equal(path.join(base, 'index.html'))
    chai
      .expect(safePath.resolveInside(base, '/articles/a.html'))
      .to.equal(path.join(base, 'articles/a.html'))
    chai
      .expect(safePath.resolveInside(base, 'a/../b.html'))
      .to.equal(path.join(base, 'b.html'))
    chai.expect(safePath.resolveInside(base, '')).to.equal(base)
  })

  it('safePath.resolveInside() refuses paths that leave the base', function () {
    chai.expect(safePath.resolveInside(base, '../abe.json')).to.equal(null)
    chai
      .expect(safePath.resolveInside(base, '/../../etc/passwd'))
      .to.equal(null)
    chai.expect(safePath.resolveInside(base, '..')).to.equal(null)
    chai
      .expect(safePath.resolveInside(base, '%2e%2e/abe.json', {decode: true}))
      .to.equal(null)
    chai
      .expect(safePath.resolveInside(base, '%E0%A4%A', {decode: true}))
      .to.equal(null)
    chai.expect(safePath.resolveInside(base, 'a.html\0.png')).to.equal(null)
    chai.expect(safePath.resolveInside(base, null)).to.equal(null)
    // a sibling folder sharing the prefix is outside
    chai
      .expect(safePath.resolveInside(base, '../public-secret/x'))
      .to.equal(null)
  })

  it('safePath.isSafeName()', function () {
    chai.expect(safePath.isSafeName('months.json')).to.equal(true)
    chai.expect(safePath.isSafeName('../abe.json')).to.equal(false)
    chai.expect(safePath.isSafeName('a/b.json')).to.equal(false)
    chai.expect(safePath.isSafeName('.hidden')).to.equal(false)
    chai.expect(safePath.isSafeName('a..json')).to.equal(false)
    chai.expect(safePath.isSafeName(undefined)).to.equal(false)
  })
})

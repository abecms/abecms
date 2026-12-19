import chai from 'chai'

import {coreUtils} from '../../../../src/cli/index.js'

const {shared} = coreUtils
const expect = chai.expect

describe('coreUtils.shared', function () {
  beforeEach(function () {
    shared.db().exec(`
      DELETE FROM versions; DELETE FROM rate_limits; DELETE FROM locks;
      DELETE FROM activities; DELETE FROM sessions;
    `)
  })

  it('bump() counts the changes of a cache', function () {
    expect(shared.version('posts')).to.equal(0)
    expect(shared.bump('posts')).to.equal(1)
    expect(shared.bump('posts')).to.equal(2)
    expect(shared.version('posts')).to.equal(2)
    expect(shared.version('thumbs')).to.equal(0)
  })

  it('hit() counts in a fixed window, then starts again', function () {
    expect(shared.hit('k', 1000, 0)).to.deep.equal({count: 1, reset: 1000})
    expect(shared.hit('k', 1000, 500)).to.deep.equal({count: 2, reset: 1000})
    expect(shared.hit('k', 1000, 1000)).to.deep.equal({count: 1, reset: 2000})
    shared.resetHits('k')
    expect(shared.hit('k', 1000, 1500).count).to.equal(1)
  })

  it('lock() lets one owner hold a lock until it expires', function () {
    expect(shared.lock('job', 1000, 0)).to.be.true
    expect(shared.isLocked('job', 10)).to.be.true
    // another instance (owner) cannot take it before it expires
    shared
      .db()
      .prepare("UPDATE locks SET owner = 'other:1' WHERE name = 'job'")
      .run()
    expect(shared.lock('job', 1000, 500)).to.be.false
    expect(shared.lock('job', 1000, 1000)).to.be.true
    shared.unlock('job')
    expect(shared.isLocked('job', 1000)).to.be.false
  })

  it('unlock() leaves a lock held by another owner', function () {
    shared
      .db()
      .prepare("INSERT INTO locks VALUES ('job', 'other:1', ?)")
      .run(Date.now() + 1000)
    shared.unlock('job')
    expect(shared.isLocked('job')).to.be.true
  })

  it('addActivity() keeps the most recent entries', function () {
    for (let i = 1; i <= 5; i++) shared.addActivity({n: i}, 3)
    expect(shared.activities()).to.deep.equal([{n: 3}, {n: 4}, {n: 5}])
  })
})

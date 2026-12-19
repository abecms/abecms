import chai from 'chai'

const expect = chai.expect

describe('Template builder composition', function () {
  let compose

  // TypeScript of the back office islands, loaded with Node's type stripping
  before(async function () {
    if (!process.features.typescript) this.skip()
    compose =
      await import('../../../src/server/ui/src/islands/template-builder/compose.ts')
  })

  it('inserts and moves blocks', function () {
    const {insert, move} = compose
    expect(insert(['a', 'b'], 1, 'x')).to.deep.equal(['a', 'x', 'b'])
    expect(insert(['a'], 9, 'x')).to.deep.equal(['a', 'x'])
    // before the item that was at `to`
    expect(move(['a', 'b', 'c'], 0, 2)).to.deep.equal(['b', 'a', 'c'])
    expect(move(['a', 'b', 'c'], 0, 3)).to.deep.equal(['b', 'c', 'a'])
    expect(move(['a', 'b', 'c'], 2, 0)).to.deep.equal(['c', 'a', 'b'])
    expect(move(['a', 'b'], 5, 0)).to.deep.equal(['a', 'b'])
  })

  it('names blocks and checks template names like the server', function () {
    expect(compose.blockLabel('blocks/text-columns.png')).to.equal(
      'text columns',
    )
    expect(compose.blockFolder('blocks/text-columns.png')).to.equal('blocks')
    expect(compose.blockFolder('hero.png')).to.equal('')
    const {templateNameError: check} = compose
    expect(check('pages/landing', [])).to.equal(null)
    expect(check('', [])).to.equal('Enter a name')
    expect(check('my page', [])).to.match(/letters/)
    expect(check('../x', [])).to.match(/letters/)
    expect(check('home', ['home'])).to.match(/exists/)
  })
})

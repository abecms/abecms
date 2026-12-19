import chai from 'chai'

import {coreUtils} from '../../../../src/cli/index.js'

const {expect} = chai
const op = coreUtils.objectPath

describe('coreUtils.objectPath', function () {
  const data = () => ({a: {b: [{c: 1}]}, 'x y': 2})

  it('reads dotted, bracketed, quoted and numeric-dot paths', function () {
    const o = data()
    expect(op.resolve(o, 'a.b[0].c')).to.equal(1)
    expect(op.resolve(o, 'a["b"][0]["c"]')).to.equal(1)
    expect(op.resolve(o, "a['b'][0]")).to.deep.equal({c: 1})
    expect(op.resolve(o, '.a.b.0.c')).to.equal(1)
    expect(op.resolve(o, '["x y"]')).to.equal(2)
    expect(op.resolve(o, ['a', 'b', '0', 'c'])).to.equal(1)
    expect(op.resolve(o, '')).to.equal(o)
  })

  it('returns undefined for a missing leaf and throws through a missing parent, like eval', function () {
    const o = data()
    expect(op.resolve(o, 'a.missing')).to.equal(undefined)
    expect(() => op.resolve(o, 'missing.leaf')).to.throw(TypeError)
    expect(op.get(o, 'missing.leaf', 'fallback')).to.equal('fallback')
  })

  it('refuses prototype keys and malformed paths', function () {
    const o = data()
    expect(() => op.resolve(o, '__proto__')).to.throw(TypeError)
    expect(() => op.resolve(o, 'a.constructor.prototype')).to.throw(TypeError)
    expect(() => op.resolve(o, 'a[0')).to.throw(SyntaxError)
    expect(() => op.resolve(o, 'a]')).to.throw(SyntaxError)
  })

  it('assigns values and never pollutes Object.prototype', function () {
    const o = data()
    op.assign(o, 'a.b[0].d', 5)
    expect(o.a.b[0].d).to.equal(5)
    expect(() => op.assign(o, 'missing.leaf', 1)).to.throw(TypeError)
    expect(() => op.assign({}, '__proto__.polluted', 1)).to.throw(TypeError)
    expect(() => op.assign({}, 'constructor.prototype.polluted', 1)).to.throw(
      TypeError,
    )
    expect({}.polluted).to.equal(undefined)
  })

  it('treats code as literal keys and never executes it', function () {
    const o = data()
    expect(op.parse('a;process.exit(1)')).to.deep.equal([
      'a;process',
      'exit(1)',
    ])
    expect(op.get(o, 'a;process.exit(1)', 'x')).to.equal('x')
    expect(op.get(o, 'a.b.constructor("return 1")()', 'x')).to.equal('x')
  })
})

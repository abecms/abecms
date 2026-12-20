import chai from 'chai'

const expect = chai.expect

describe('Editor form values', function () {
  let values

  // TypeScript of the back office islands, loaded with Node's type stripping
  before(async function () {
    if (!process.features.typescript) this.skip()
    values =
      await import('../../../src/server/ui/src/islands/editor-form/values.ts')
  })

  const field = (key, type = 'text', extra = {}) => ({
    key,
    type,
    label: key,
    required: false,
    readOnly: false,
    options: [],
    ...extra,
  })

  it('reads the post values as strings', function () {
    expect(values.initialValue(null)).to.equal('')
    expect(values.initialValue(3)).to.equal('3')
    expect(values.initialValue(['a'])).to.equal('["a"]')
  })

  it('writes only the fields the user changed', function () {
    const post = {
      title: 'Old',
      color: ['red'],
      author: {name: 'Ada', role: 'Writer'},
      tags: 'news',
      abe_source: {x: 1},
    }
    const fields = [
      field('title'),
      field('color'),
      field('author.name'),
      field('tags', 'checkbox'),
    ]
    const result = values.applyValues(
      post,
      fields,
      {title: 'New', color: '["red"]', 'author.name': 'Grace', tags: ''},
      new Set(['title', 'author.name', 'tags']),
    )
    expect(result).to.deep.equal({
      title: 'New',
      color: ['red'],
      author: {name: 'Grace', role: 'Writer'},
    })
    // the post itself is left alone
    expect(post.title).to.equal('Old')
  })

  it('refuses paths that would reach the prototype', function () {
    const post = {}
    values.setPath(post, '__proto__.polluted', 'yes')
    expect({}.polluted).to.equal(undefined)
    values.setPath(post, 'a.b', 'c')
    expect(post).to.deep.equal({a: {b: 'c'}})
  })

  it('joins checkbox choices in the order of the options', function () {
    expect(values.choices('news, tech')).to.deep.equal(['news', 'tech'])
    expect(
      values.joinChoices(['tech', 'news'], ['news', 'sport', 'tech']),
    ).to.equal('news, tech')
  })

  it('converts dates between the field format and the date input', function () {
    expect(values.toIsoDate('25/12/2026', 'DD/MM/YYYY')).to.equal('2026-12-25')
    expect(values.fromIsoDate('2026-12-25', 'DD/MM/YYYY')).to.equal(
      '25/12/2026',
    )
    expect(values.toIsoDate('2026.12.25', 'YYYY.MM.DD')).to.equal('2026-12-25')
    expect(values.toIsoDate('soon', 'DD/MM/YYYY')).to.equal('')
    expect(values.dateEditable('DD/MM/YYYY')).to.equal(true)
    expect(values.dateEditable('D MMMM YYYY')).to.equal(false)
  })

  it('checks the required fields, except for a draft or a rejection', function () {
    const fields = [
      field('title', 'text', {required: true}),
      field('lead', 'text', {required: true, readOnly: true}),
    ]
    expect(
      values.missingRequired(fields, {title: ' ', lead: ''}).map((f) => f.key),
    ).to.deep.equal(['title'])
    expect(values.checksRequired('publish')).to.equal(true)
    expect(values.checksRequired('reject')).to.equal(false)
  })
})

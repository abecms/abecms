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
      values.missingRequired(fields, {title: ' ', lead: ''}).map((f) => f.id),
    ).to.deep.equal(['title'])
    const list = {
      kind: 'list',
      name: 'links',
      title: 'links',
      fields: [field('label', 'text', {required: true})],
      items: [],
    }
    const rows = {
      links: [
        {id: 'a', origin: 0, values: {label: 'ok'}},
        {id: 'b', origin: null, values: {label: ''}},
      ],
    }
    expect(
      values.missingRequired([], {}, [list], rows).map((f) => f.id),
    ).to.deep.equal(['links[b].label'])
    expect(values.checksRequired('publish')).to.equal(true)
    expect(values.checksRequired('reject')).to.equal(false)
  })

  it('writes the items of a changed list, keeping what the form does not edit', function () {
    const list = {
      kind: 'list',
      name: 'links',
      title: 'links',
      fields: [field('label'), field('icon', 'image', {thumbs: ['32x32']})],
      items: [],
    }
    const post = {
      links: [{label: 'A', extra: 'keep'}, {label: 'B'}],
    }
    const rows = {
      links: [
        {id: '2', origin: 1, values: {label: 'B', icon: ''}},
        {id: '1', origin: 0, values: {label: 'A2', icon: '/i/a.png'}},
        {id: '3', origin: null, values: {label: '', icon: ''}},
      ],
    }
    const result = values.applyValues(
      post,
      [],
      {},
      new Set(['links']),
      [list],
      rows,
    )
    expect(result.links).to.deep.equal([
      {label: 'B', icon: ''},
      {
        label: 'A2',
        extra: 'keep',
        icon: '/i/a.png',
        icon_32x32: '/i/a_32x32.png',
      },
    ])
    // an untouched list is left as it is
    const same = values.applyValues(post, [], {}, new Set(), [list], rows)
    expect(same.links).to.deep.equal(post.links)
  })

  it('writes a source as one entry or a list of entries', function () {
    const single = field('category', 'source', {source: {mode: 'select'}})
    const many = field('tags', 'source', {source: {mode: 'multiple'}})
    const result = values.applyValues(
      {},
      [single, many],
      {category: [{id: 1}], tags: ['a', 'b']},
      new Set(['category', 'tags']),
    )
    expect(result).to.deep.equal({category: {id: 1}, tags: ['a', 'b']})
    expect(
      values.applyValues({}, [single], {category: []}, new Set(['category'])),
    ).to.deep.equal({category: ''})
  })

  it('labels source entries and fills a remote URL', function () {
    expect(
      values.labelOf({name: 'Ada', city: 'Paris'}, '{{name}} ({{city}})'),
    ).to.equal('Ada (Paris)')
    expect(values.labelOf({name: 'Ada'}, 'name')).to.equal('Ada')
    expect(values.labelOf('red', null)).to.equal('red')
    expect(values.sameEntry({a: 1}, {a: 1})).to.equal(true)
    expect(values.fillUrl('/api?lang={{lang}}&q=', {lang: 'fr & en'})).to.equal(
      '/api?lang=fr%20%26%20en&q=',
    )
  })

  it('moves an item of a list', function () {
    const rows = ['a', 'b', 'c'].map((id) => ({id, origin: null, values: {}}))
    expect(values.moveRow(rows, 2, 0).map((row) => row.id)).to.deep.equal([
      'c',
      'a',
      'b',
    ])
    expect(values.moveRow(rows, 0, -1)).to.equal(rows)
  })

  describe('path', function () {
    let path

    before(async function () {
      if (!process.features.typescript) this.skip()
      path =
        await import('../../../src/server/ui/src/islands/editor-form/path.ts')
    })

    it('fills the name pattern, reading into source entries', function () {
      const values = {
        title: 'Hello <World> & co',
        year: [{short: 19}],
        month: {short: '03'},
      }
      expect(path.renderSlug('{{title}}', values)).to.equal('Hello World  co')
      expect(
        path.renderSlug('acl-{{year[0].short}}{{month[0].short}}', values),
      ).to.equal('acl-1903')
      expect(path.renderSlug('{{missing}}-{{slugify title}}', values)).to.equal(
        '-',
      )
      expect(path.lookup({a: 1}, '__proto__')).to.equal(undefined)
    })

    it('makes the path and the URL of a post', function () {
      expect(
        path.postPath(['articles', ''], '{{name}}', {name: 'My Post!'}),
      ).to.equal('articles/My-Post')
      expect(path.postPath(['articles'], '{{name}}', {name: ''})).to.equal('')
      expect(path.linkOf('articles/My-Post', '.html')).to.equal(
        '/articles/my-post.html',
      )
      expect(path.extensionOf('/a/b.htm')).to.equal('.htm')
    })

    it('lists the folders of each level picked', function () {
      const tree = [
        {name: 'a', folders: [{name: 'b', folders: []}]},
        {name: 'c', folders: []},
      ]
      const {levels, picked} = path.folderLevels(tree, ['a', 'x', 'y'])
      expect(levels.map((level) => level.map((f) => f.name))).to.deep.equal([
        ['a', 'c'],
        ['b'],
      ])
      expect(picked).to.deep.equal(['a'])
      expect(path.folderLevels(tree, []).levels).to.have.length(1)
    })
  })

  describe('rich text', function () {
    let rich

    before(async function () {
      if (!process.features.typescript) this.skip()
      rich =
        await import('../../../src/server/ui/src/islands/editor-form/rich.ts')
    })

    it('reads the tools a toolbar attribute asks for', function () {
      expect(rich.toolsOf(null).size).to.equal(rich.TOOLS.length)
      expect(rich.toolsOf('*').size).to.equal(rich.TOOLS.length)
      expect([...rich.toolsOf('bold, italic,smiley,code')]).to.deep.equal([
        'bold',
        'italic',
        'code',
      ])
    })

    it('tells the markup the visual editor would drop', function () {
      expect([
        ...rich.markupOf(
          '<p style="text-align: center"><a href="/x" target=\'_blank\'>a</a><b>c</b></p>',
        ),
      ]).to.deep.equal([
        'p',
        'p{text-align}',
        'a',
        'a[href]',
        'a[target]',
        'strong',
      ])
      expect(
        rich.lostMarkup(
          '<div class="box"><em>a</em></div><video controls></video>',
          '<p><i>a</i></p>',
        ),
      ).to.deep.equal(['div', 'div[class]', 'video', 'video[controls]'])
      expect(
        rich.lostMarkup(
          '<b>a</b> <strike>b</strike>',
          '<p><strong>a</strong> <strike>b</strike></p>',
        ),
      ).to.deep.equal([])
    })

    it('saves an empty text as nothing', function () {
      expect(rich.cleanHtml('<p></p>')).to.equal('')
      expect(rich.cleanHtml('<p><br></p>')).to.equal('')
      expect(rich.cleanHtml('<p>a</p>')).to.equal('<p>a</p>')
    })
  })
})

import chai from 'chai'
import path from 'path'
import {config, cmsEditor} from '../../../../src/cli/index.js'
config.set({root: path.join(process.cwd(), 'tests', 'unit', 'fixtures')})

const expect = chai.expect

const template = [
  "{{abe type='text' key='title' desc='Title' required='true' max-length='40' order='1'}}",
  "{{abe type='date' key='day' desc='Day' format='DD/MM/YYYY' order='2'}}",
  "{{abe type='checkbox' key='tags' desc='Tags' options='news, tech' order='3'}}",
  "{{abe type='textarea' key='lead' reload='true' hint='Short' order='4'}}",
  "{{abe type='text' key='author.name' desc='Name' order='5'}}",
  "{{abe type='text' key='author.role' desc='Role' order='6'}}",
  "{{abe type='text' key='g1' group='Grouped' order='7'}}",
  "{{abe type='text' key='g2' group='Grouped' order='8'}}",
  "{{abe type='data' key='color' source='[\"red\", \"green\"]' order='9'}}",
  "{{#each links}}{{abe type='text' key='links.label' desc='Label'}}{{/each}}",
  "{{abe type='text' key='seo.description' tab='seo'}}",
].join('\n')

const json = {
  abe_meta: {template: 'schema', link: '/schema.html', status: 'draft'},
  title: 'Hello',
  day: '20/12/2026',
  tags: 'news',
  author: {name: 'Ada'},
  color: ['red'],
  links: [{label: 'L1'}],
}

describe('Editor schema', function () {
  let schema

  before(async function () {
    const result = await cmsEditor.editor.create(template, json)
    schema = cmsEditor.schema.toSchema(result.form, {status: 'draft', json})
  })

  const sectionsOf = (name) =>
    schema.tabs.find((tab) => tab.name === name).sections
  const allFields = () =>
    schema.tabs.flatMap((tab) =>
      tab.sections.flatMap((section) => section.fields ?? []),
    )
  const field = (key) => allFields().find((entry) => entry.key === key)

  it('describes each field with its type, options and value', function () {
    expect(field('title')).to.include({
      type: 'text',
      label: 'Title',
      required: true,
      maxLength: 40,
      value: 'Hello',
      readOnly: false,
    })
    expect(field('day')).to.include({type: 'date', format: 'DD/MM/YYYY'})
    expect(field('tags').options).to.deep.equal(['news', 'tech'])
    expect(field('lead')).to.include({
      reload: true,
      hint: 'Short',
      label: 'lead',
    })
  })

  it('puts the fields of a block, and of a group, in one section', function () {
    const sections = sectionsOf('default')
    const author = sections.find((section) => section.title === 'author')
    expect(author.fields.map((entry) => entry.key)).to.deep.equal([
      'author.name',
      'author.role',
    ])
    const grouped = sections.find((section) => section.title === 'Grouped')
    expect(grouped.fields.map((entry) => entry.key)).to.deep.equal(['g1', 'g2'])
  })

  it('describes a list by the fields of one item and the item values', function () {
    const list = sectionsOf('default').find(
      (section) => section.kind === 'list',
    )
    expect(list).to.include({name: 'links', title: 'links'})
    expect(list.fields.map((entry) => [entry.key, entry.label])).to.deep.equal([
      ['label', 'Label'],
    ])
    expect(list.fields[0].value).to.equal('')
    expect(list.items).to.deep.equal([{label: 'L1'}])
  })

  it('describes a source with its choices and how they are picked', function () {
    const color = field('color')
    expect(color.type).to.equal('source')
    expect(color.value).to.deep.equal(['red'])
    expect(color.source).to.deep.include({
      mode: 'multiple',
      remote: null,
      refresh: null,
    })
    expect(color.source.choices).to.deep.equal([
      {value: 'red', label: 'red'},
      {value: 'green', label: 'green'},
    ])
  })

  it('tells a select, a multiple pick and an autocomplete apart', function () {
    const {sourceOf} = cmsEditor.schema
    expect(sourceOf({source: ['a'], 'max-length': '1'}).mode).to.equal('select')
    expect(sourceOf({source: ['a'], 'max-length': '3'}).mode).to.equal(
      'multiple',
    )
    const remote = sourceOf({
      source: 'https://example.com/search?q=',
      autocomplete: 'true',
    })
    expect(remote).to.include({
      mode: 'autocomplete',
      remote: 'https://example.com/search?q=',
    })
    expect(remote.choices).to.deep.equal([])
    expect(
      sourceOf({
        source: [{name: 'Ada', city: 'Paris'}],
        display: '{{name}} ({{city}})',
      }).choices[0].label,
    ).to.equal('Ada (Paris)')
    expect(
      sourceOf({
        source: [],
        sourceString: 'select * from articles',
        autocomplete: 'true',
        prefill: 'true',
        'prefill-quantity': '3',
      }).refresh,
    ).to.deep.equal({
      sourceString: 'select * from articles',
      prefillQuantity: '3',
    })
  })

  it('keeps the tabs, and the path tab only with a path to describe', function () {
    const names = schema.tabs.map((tab) => tab.name)
    expect(names[0]).to.equal('default')
    expect(names).to.include('seo')
    expect(names).not.to.include('slug')
  })

  it('reads a field type from the abe tag type', function () {
    expect(cmsEditor.schema.fieldType({type: 'rich'})).to.equal('rich')
    expect(cmsEditor.schema.fieldType({type: 'image'})).to.equal('image')
    expect(cmsEditor.schema.fieldType({type: 'data', source: []})).to.equal(
      'source',
    )
    expect(cmsEditor.schema.fieldType({})).to.equal('text')
  })

  it('describes the path tab: folders, templates and the fields of a name', async function () {
    const precontrib = await cmsEditor.editor.create(
      [
        "{{abe type='text' key='name' desc='Name' required='true' tab='slug' precontribTemplate='news'}}",
        "{{abe type='text' key='hidden' tab='slug' editable='false' precontribTemplate='news'}}",
      ].join('\n'),
      {name: 'my-news'},
      true,
    )
    const path = cmsEditor.schema.toPath({
      link: '/articles/2026/my-news.html',
      template: 'news',
      structure: [
        {
          path: '/site/structure/articles',
          folders: [{path: '/site/structure/articles/2026', folders: []}],
        },
      ],
      templates: [{name: 'news'}, {name: 'page'}],
      slugs: {news: '{{name}}'},
      precontribs: [precontrib],
    })
    expect(path).to.include({
      kind: 'path',
      link: '/articles/2026/my-news.html',
      template: 'news',
    })
    expect(path.folders).to.deep.equal(['articles', '2026'])
    expect(path.tree).to.deep.equal([
      {name: 'articles', folders: [{name: '2026', folders: []}]},
    ])
    expect(
      path.templates.map((entry) => [entry.name, entry.slug]),
    ).to.deep.equal([
      ['news', '{{name}}'],
      ['page', '{{name}}'],
    ])
    expect(
      path.templates[0].fields.map((field) => [field.key, field.value]),
    ).to.deep.equal([['name', 'my-news']])
    expect(path.templates[0].fields[0].required).to.equal(true)
    expect(path.templates[1].fields).to.deep.equal([])
    expect(path.canDuplicate).to.be.a('boolean')

    const result = await cmsEditor.editor.create(template, json)
    const withPath = cmsEditor.schema.toSchema(result.form, {
      status: 'draft',
      json,
      path,
    })
    const slug = withPath.tabs.find((tab) => tab.name === 'slug')
    expect(slug.sections).to.deep.equal([path])
  })

  it('describes a post to create: no link, no folder, only create', function () {
    const path = cmsEditor.schema.toPath({
      extension: 'htm',
      structure: [{path: '/site/structure/articles', folders: []}],
      templates: [{name: 'news'}],
      slugs: {news: '{{name}}'},
      precontribs: [],
    })
    expect(path).to.include({
      kind: 'path',
      title: 'New content',
      link: null,
      template: null,
      extension: '.htm',
      canDuplicate: false,
      canUpdate: false,
    })
    expect(path.folders).to.deep.equal([])
    expect(path.canCreate).to.be.a('boolean')
  })
})

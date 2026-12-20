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
    schema = cmsEditor.schema.toSchema(result.form, {status: 'draft'})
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

  it('marks what the form does not edit yet', function () {
    const sections = sectionsOf('default')
    const list = sections.find((section) => section.kind === 'unsupported')
    expect(list).to.include({title: 'links', reason: 'list'})
    const color = sections
      .flatMap((section) => section.unsupported ?? [])
      .find((entry) => entry.key === 'color')
    expect(color).to.include({reason: 'source'})
    expect(field('color')).to.equal(undefined)
  })

  it('keeps the tabs, with the path tab last', function () {
    const names = schema.tabs.map((tab) => tab.name)
    expect(names[0]).to.equal('default')
    expect(names).to.include('seo')
    expect(names[names.length - 1]).to.equal('slug')
    expect(sectionsOf('slug')[0]).to.include({
      kind: 'unsupported',
      reason: 'slug',
    })
  })

  it('reads a field type from the abe tag type', function () {
    expect(cmsEditor.schema.fieldType({type: 'rich'})).to.equal('rich')
    expect(cmsEditor.schema.fieldType({type: 'image'})).to.equal('image')
    expect(cmsEditor.schema.fieldType({type: 'data', source: []})).to.equal(
      'source',
    )
    expect(cmsEditor.schema.fieldType({})).to.equal('text')
  })
})

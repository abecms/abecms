import chai from 'chai'
import path from 'path'

import {abeExtend, cmsEditor, config} from '../../../src/cli/index.js'
config.set({root: path.join(import.meta.dirname, '../fixtures')})

const expect = chai.expect

// Field types the plugins add to the post editor (abe.json "fields")
describe('Plugin field types', function () {
  let plugins, saved

  beforeEach(function () {
    plugins = abeExtend.plugins.instance
    saved = plugins._plugins
  })

  afterEach(function () {
    plugins._plugins = saved
  })

  it('keeps the valid types, the first plugin to declare one wins', function () {
    plugins._plugins = [
      {
        id: 'one',
        public: '/x',
        manifest: {
          fields: {
            code: 'code-field.js',
            'Bad Name': 'a.js',
            rich: 'rich.js',
            escape: '../secret.js',
          },
        },
      },
      {
        id: 'two',
        public: '/y',
        manifest: {fields: {code: 'other.js', map: 'map.js'}},
      },
      {id: 'three', public: null, manifest: {fields: {chart: 'chart.js'}}},
      {id: 'four', manifest: {fields: 'nope'}},
    ]
    expect([...plugins.getFieldTypes()]).to.deep.equal([
      ['code', {plugin: 'one', module: '/abecms/plugins/one/code-field.js'}],
      ['map', {plugin: 'two', module: '/abecms/plugins/two/map.js'}],
    ])
  })

  it('gives a tag of a plugin type to the plugin, with its attributes', function () {
    plugins._plugins = [
      {id: 'one', public: '/x', manifest: {fields: {code: 'code-field.js'}}},
    ]
    const field = cmsEditor.schema.toField(
      {
        type: 'code',
        key: 'snippet',
        desc: 'Snippet',
        mode: 'css',
        order: 3,
        value: 'a {}',
        sourceString: null,
      },
      true,
    )
    expect(field.type).to.equal('plugin')
    expect(field.value).to.equal('a {}')
    expect(field.plugin).to.deep.equal({
      type: 'code',
      id: 'one',
      module: '/abecms/plugins/one/code-field.js',
      params: {type: 'code', desc: 'Snippet', mode: 'css', order: '3'},
    })
  })

  it('keeps the core types when no plugin declares the type', function () {
    plugins._plugins = []
    expect(cmsEditor.schema.fieldType({type: 'code'})).to.equal('text')
    expect(cmsEditor.schema.fieldType({type: 'textarea'})).to.equal('textarea')
  })
})

import chai from 'chai'
import fs from 'fs'
import os from 'os'
import path from 'path'
import sinon from 'sinon'

import {Manager} from '../../../src/cli/index.js'
import route from '../../../src/server/routes/post-build-template.js'
import {builderState} from '../../../src/server/routes/build-template-utils.js'

const expect = chai.expect

// The template builder's save, on a theme made in a temporary folder
describe('POST /abe/build-template', function () {
  let dir, saved

  function post(body) {
    const res = {
      statusCode: 200,
      status(code) {
        this.statusCode = code
        return this
      },
      json(value) {
        this.body = value
        return this
      },
    }
    route({body}, res)
    return res
  }

  beforeEach(function () {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'abe-builder-'))
    const templates = path.join(dir, 'templates')
    const partials = path.join(dir, 'partials')
    fs.mkdirSync(path.join(partials, 'blocks'), {recursive: true})
    fs.mkdirSync(templates)
    fs.writeFileSync(
      path.join(templates, 'layout.html'),
      '<body>\n{{abe type="region"}}\n</body>\n',
    )
    for (const name of ['hero', 'cols']) {
      fs.writeFileSync(path.join(partials, 'blocks', name + '.html'), name)
      fs.writeFileSync(path.join(partials, 'blocks', name + '.png'), '')
    }
    saved = {
      pathTemplates: Manager.instance.pathTemplates,
      pathPartials: Manager.instance.pathPartials,
    }
    Manager.instance.pathTemplates = templates
    Manager.instance.pathPartials = partials
    sinon.stub(Manager.instance, 'changed')
  })

  afterEach(function () {
    Manager.instance.changed.restore()
    Object.assign(Manager.instance, saved)
    fs.rmSync(dir, {recursive: true, force: true})
  })

  it('writes the layout with the blocks imported in order', function () {
    const res = post({
      name: 'pages/landing',
      partials: 'blocks/cols.png,/blocks/hero.png',
    })
    expect(res.body).to.deep.equal({success: 1, template: 'pages/landing'})
    const text = fs.readFileSync(
      path.join(dir, 'templates', 'pages', 'landing.html'),
      'utf8',
    )
    expect(text).to.equal(
      '<body>\n{{abe type="import" file="blocks/cols.html"}}\n' +
        '{{abe type="import" file="blocks/hero.html"}}\n\n</body>\n',
    )
    expect(Manager.instance.changed.calledWith('structure')).to.equal(true)
  })

  it('refuses what it cannot or must not write', function () {
    expect(post({name: 'x', partials: ''}).statusCode).to.equal(400)
    expect(
      post({name: '../x', partials: 'blocks/hero.png'}).statusCode,
    ).to.equal(400)
    expect(post({name: 'x', partials: '../secret.png'}).statusCode).to.equal(
      400,
    )
    expect(post({name: 'x', partials: 'blocks/nope.png'}).statusCode).to.equal(
      404,
    )
    expect(
      post({name: 'layout', partials: 'blocks/hero.png'}).statusCode,
    ).to.equal(409)
    fs.writeFileSync(
      path.join(dir, 'templates', 'layout.html'),
      '<body></body>',
    )
    expect(post({name: 'x', partials: 'blocks/hero.png'}).statusCode).to.equal(
      422,
    )
    fs.rmSync(path.join(dir, 'templates', 'layout.html'))
    expect(post({name: 'x', partials: 'blocks/hero.png'}).statusCode).to.equal(
      404,
    )
  })

  it('tells the builder about the blocks, templates and layout', function () {
    expect(builderState()).to.deep.equal({
      blocks: ['blocks/cols.png', 'blocks/hero.png'],
      templates: ['layout'],
      layout: 'ok',
    })
  })
})

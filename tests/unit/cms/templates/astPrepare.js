var chai = require('chai')
var expect = chai.expect
var fs = require('fs')
var path = require('path')

var cmsTemplates = require('../../../../src/cli').cmsTemplates
var Page = require('../../../../src/cli').Page

var golden = require('./golden-utils')

var templates = fs
  .readdirSync(path.join(golden.GOLDEN_DIR, 'templates'))
  .filter(function (f) {
    return f.endsWith('.html')
  })

describe('cmsTemplates.astPrepare', function () {
  afterEach(function () {
    cmsTemplates.astPrepare.clearCache()
  })

  describe('golden templates', function () {
    templates.forEach(function (file) {
      golden.MODES.forEach(function (mode) {
        it(mode + ' page matches its snapshot: ' + file, function () {
          expect(golden.renderGolden(file, mode)).to.equal(
            golden.readExpected(file, mode),
          )
        })
      })
    })
  })

  describe('prepareTemplate', function () {
    var prepare = function (t, json, mode) {
      return cmsTemplates.astPrepare.prepareTemplate(
        t,
        json || {},
        mode || 'editor',
      )
    }

    it('wraps each occurrence of a repeated tag once', function () {
      var out = prepare(
        "<p>{{abe type='text' key='t'}}</p><i>{{abe type='text' key='t'}}</i>",
      )
      expect(out.match(/<!--ABE /g)).to.have.length(2)
      expect(out).to.not.contain('<!--ABE---><!--ABE')
    })

    it('removes only the hidden tag, not its neighbours', function () {
      var out = prepare(
        "<p>{{abe type='text' key='a' visible='false'}}{{abe type='text' key='b'}}</p>",
        {},
        'html',
      )
      expect(out).to.equal("<p>{{abe type='text' key='b'}}</p>")
    })

    it('marks a tag in an attribute on its element, never inside the attribute', function () {
      var out = prepare("<body class=\"x-{{abe type='text' key='s'}}\">")
      expect(out).to.equal(
        '<body data-abe-attr-s="class" data-abe-s="s" class="x-{{abe type=\'text\' key=\'s\'}}">',
      )
    })

    it('reads attributes whose values contain the other quote', function () {
      var out = prepare("<p>{{abe type='text' key='k' desc=\"l'été\"}}</p>")
      expect(out).to.contain('data-abe-k="k"')
    })

    it('ignores tags written in HTML comments', function () {
      var out = prepare("<!-- {{abe type='text' key='k'}} -->")
      expect(out).to.equal("<!-- {{abe type='text' key='k'}} -->")
    })

    it('adds no comment marker in <title> or <textarea>, where it would show as text', function () {
      var t =
        "<title>{{abe type='text' key='t'}}</title><textarea>{{abe type='text' key='x'}}</textarea>"
      expect(prepare(t)).to.equal(t)
    })

    it('uses the real {{#each}} nesting', function () {
      var out = prepare(
        "{{#each a}}{{#each b}}<i>{{abe type='text' key='b.x'}}</i>{{/each}}{{/each}}",
        {},
        'html',
      )
      expect(out).to.contain("dictionnary='b' type='text' key='b{{@index}}-x'")
    })

    it('does not mark unknown types as text', function () {
      expect(prepare("<p>{{abe type='taxi' key='k'}}</p>")).to.equal(
        "<p>{{abe type='taxi' key='k'}}</p>",
      )
    })

    it('throws the Handlebars error when the template cannot be parsed', function () {
      expect(function () {
        prepare('{{{{raw}}}}test{{{{raw}}}}')
      }).to.throw(/Lexical error|Parse error/)
    })
  })

  describe('Page', function () {
    it('reuses the compiled template across pages', function () {
      var t = "<p>{{abe type='text' key='t'}}</p>"
      var a = cmsTemplates.astPrepare.getCompiled(t, {}, true)
      var b = cmsTemplates.astPrepare.getCompiled(t, {t: 'other'}, true)
      expect(a).to.equal(b)
      expect(new Page(t, {t: 'A'}, true).html).to.contain('<p>A</p>')
      expect(new Page(t, {t: 'B'}, true).html).to.contain('<p>B</p>')
    })

    it('prepares again when the abe_source keys change', function () {
      var t = '{{#each s}}<i>{{this}}</i>{{/each}}'
      var a = cmsTemplates.astPrepare.getCompiled(t, {}, false)
      var b = cmsTemplates.astPrepare.getCompiled(
        t,
        {abe_source: {s: []}},
        false,
      )
      expect(a).to.not.equal(b)
    })

    it('compiles a raw block when publishing and keeps it as text in the editor', function () {
      var t = '<p>{{{{raw}}}}{{x}}{{{{/raw}}}}</p>'
      expect(new Page(t, {x: 'X'}, true).html).to.contain('<p>X</p>')
      expect(new Page(t, {x: 'X'}, false).html).to.contain('<p>{{x}}</p>')
    })

    it('throws on a template Handlebars rejects', function () {
      expect(function () {
        new Page('{{{{raw}}}}test{{{{raw}}}}', {}, true)
      }).to.throw()
    })
  })
})

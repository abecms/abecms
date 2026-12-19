var chai = require('chai')
var expect = chai.expect
var fs = require('fs')
var path = require('path')

var config = require('../../../../src/cli').config
var cmsTemplates = require('../../../../src/cli').cmsTemplates
var Page = require('../../../../src/cli').Page

var golden = require('./golden-utils')

var templates = fs
  .readdirSync(path.join(golden.GOLDEN_DIR, 'templates'))
  .filter(function (f) {
    return f.endsWith('.html')
  })

// Templates where the regex pipeline is known to produce a wrong published
// page. The expected output is the AST one; the regex engine is asserted to
// still differ so that this list stays accurate.
var KNOWN_REGEX_BUGS = {
  'edge-hidden-same-line.html':
    'a visible="false" tag removes the whole line, visible tags included',
  'edge-slug-same-line.html':
    'a type="slug" tag removes the whole line, visible tags included',
}

// Marker names the editor front end reads, extracted from an editor page.
function markers(html) {
  var set = new Set()
  var rest = html.replace(
    /<!-- \[\[([^\]]+)\]\] (\S*) -->/g,
    function (m, key, escaped) {
      set.add('[[' + key + ']]')
      unescape(escaped).replace(/data-abe-[^\s=">]+="[^"]*"/g, function (x) {
        set.add('item:' + x.split('=')[0])
      })
      return ''
    },
  )
  rest.replace(/data-abe-[^\s=">]+="[^"]*"/g, function (x) {
    set.add(x)
  })
  return set
}

// Markers of the regex engine that the AST engine deliberately drops.
function droppedOnPurpose(marker) {
  return (
    // never updated by the front end when it inserts an item
    /\[index\]/.test(marker) ||
    // written inside comment text by the regex engine, unreachable by the
    // front end lookups
    /^data-abe-block=/.test(marker) ||
    // type='taxi' matched the [text|rich|...] character class
    marker === 'data-abe-title="title"'
  )
}

describe('cmsTemplates.astPrepare', function () {
  afterEach(function () {
    cmsTemplates.astPrepare.clearCache()
  })

  describe('golden templates', function () {
    templates.forEach(function (file) {
      it('published HTML is unchanged: ' + file, function () {
        var expected = golden.readExpected(file, 'html')
        expect(golden.renderGolden(file, 'html', 'ast')).to.equal(expected)
        var legacy = golden.renderGolden(file, 'html', 'regex')
        if (KNOWN_REGEX_BUGS[file]) expect(legacy).to.not.equal(expected)
        else expect(legacy).to.equal(expected)
      })

      it('editor page matches its snapshot: ' + file, function () {
        expect(golden.renderGolden(file, 'editor', 'ast')).to.equal(
          golden.readExpected(file, 'editor'),
        )
      })

      it('editor keeps every marker the front end reads: ' + file, function () {
        var ast = markers(golden.renderGolden(file, 'editor', 'ast'))
        var lost = Array.from(
          markers(golden.renderGolden(file, 'editor', 'regex')),
        ).filter(function (m) {
          return !ast.has(m) && !droppedOnPurpose(m)
        })
        expect(lost).to.deep.equal([])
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

    it('returns null when Handlebars cannot parse the template', function () {
      expect(prepare('{{{{raw}}}}test{{{{raw}}}}')).to.equal(null)
    })
  })

  describe('Page with templateEngine=ast', function () {
    var previous
    beforeEach(function () {
      previous = config.templateEngine
      config.templateEngine = 'ast'
    })
    afterEach(function () {
      config.templateEngine = previous
    })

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

    it('falls back to the regex pipeline on templates Handlebars rejects', function () {
      var html = new Page('{{{{raw}}}}test{{{{raw}}}}', {}, true).html
      expect(html).to.contain('test')
    })
  })
})

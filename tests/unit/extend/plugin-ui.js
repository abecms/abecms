import chai from 'chai'
import fse from 'fs-extra'
import os from 'os'
import path from 'path'

import {abeExtend, config} from '../../../src/cli/index.js'
import {pageData} from '../../../src/server/helpers/admin-page.js'
import {pluginMenu} from '../../../src/server/helpers/plugin-menu.js'

const expect = chai.expect
const fixtures = path.join(import.meta.dirname, '../fixtures')

// What a plugin adds to the back office: menu entries, a public folder and
// pages drawn in the layout (docs/plugins.md)
describe('Plugin UI', function () {
  let plugins, saved, routes

  beforeEach(function () {
    plugins = abeExtend.plugins.instance
    saved = plugins._plugins
    routes = config.users.routes
  })

  afterEach(function () {
    plugins._plugins = saved
    config.users.routes = routes
  })

  it('reads the manifest and the public folder of a plugin', function () {
    const plugin = plugins.getPluginConfig(
      path.join(fixtures, 'scripts') + path.sep,
      'test-script',
    )
    expect(plugin.id).to.equal('test-script')
    expect(plugin.public).to.equal(
      path.join(fixtures, 'scripts', 'test-script', 'public'),
    )
    expect(plugin.manifest.menu).to.have.length(1)
  })

  it('has an empty manifest and no public folder when there is none', function () {
    const plugin = plugins.getPluginConfig(
      path.join(fixtures, 'node_modules') + path.sep,
      'test',
    )
    expect(plugin.manifest).to.deep.equal({})
    expect(plugin.public).to.equal(null)
  })

  it('groups the menu entries by section and drops the invalid ones', function () {
    plugins._plugins = [
      {
        id: 'one',
        manifest: {
          menu: [
            {label: 'A', href: '/abe/plugin/one/a', section: 'Tools'},
            {label: 'B', href: '/abe/plugin/one/b', icon: 'code'},
            {label: 'Out', href: 'https://example.com/'},
            {label: 'Script', href: 'javascript:alert(1)'},
            {href: '/abe/plugin/one/c'},
            null,
          ],
        },
      },
      {
        id: 'two',
        manifest: {
          menu: [{label: 'C', href: '/abe/plugin/two/c', section: 'Tools'}],
        },
      },
      {id: 'three', manifest: {menu: 'not a list'}},
    ]
    expect(plugins.getMenu()).to.deep.equal([
      {
        title: 'Tools',
        items: [
          {label: 'A', href: '/abe/plugin/one/a', icon: 'plug', plugin: 'one'},
          {label: 'C', href: '/abe/plugin/two/c', icon: 'plug', plugin: 'two'},
        ],
      },
      {
        title: 'Plugins',
        items: [
          {label: 'B', href: '/abe/plugin/one/b', icon: 'code', plugin: 'one'},
        ],
      },
    ])
  })

  it('shows a role only the entries it may open, and marks the current one', function () {
    plugins._plugins = [
      {
        id: 'one',
        manifest: {
          menu: [
            {label: 'A', href: '/abe/plugin/one/a'},
            {label: 'B', href: '/abe/plugin/one/b'},
          ],
        },
      },
    ]
    config.users.routes = {review: ['/abe/plugin/one/a.*']}
    const enable = config.users.enable
    config.users.enable = true
    try {
      expect(pluginMenu('review', '/abe/plugin/one/a/12')).to.deep.equal([
        {
          title: 'Plugins',
          items: [
            {
              label: 'A',
              href: '/abe/plugin/one/a',
              iconName: 'plug',
              current: true,
            },
          ],
        },
      ])
      expect(pluginMenu('nobody', '/abe/plugin/one/a')).to.deep.equal([])
    } finally {
      config.users.enable = enable
    }
  })

  it('finds the menu-addons.html partials left from older versions', function () {
    const dir = fse.mkdtempSync(path.join(os.tmpdir(), 'abe-addons-'))
    const custom = path.join(dir, 'custom')
    fse.outputFileSync(path.join(custom, 'menu-addons.html'), '<li></li>')
    plugins._plugins = [
      {id: 'old', custom, partials: null},
      {id: 'new', custom: path.join(dir, 'none'), partials: null},
    ]
    try {
      expect(plugins.getMenuAddons()).to.include(
        path.join(custom, 'menu-addons.html'),
      )
      expect(
        plugins.getMenuAddons().filter((file) => file.startsWith(dir)),
      ).to.have.length(1)
    } finally {
      fse.removeSync(dir)
    }
  })

  describe('res.adminPage', function () {
    const req = {path: '/abe/plugin/test-script/test'}
    const res = {
      user: {
        name: 'Ada',
        username: 'ada',
        role: {workflow: 'admin', name: 'Admin'},
        password: 'hash',
      },
      locals: {csrfToken: 'token'},
    }

    beforeEach(function () {
      plugins._plugins = [
        {
          id: 'test-script',
          public: path.join(fixtures, 'scripts/test-script/public'),
          manifest: {},
        },
        {id: 'bare', public: null, manifest: {}},
      ]
    })

    it('points the module and styles at the plugin public folder', function () {
      const data = pageData('test-script', req, res, {
        title: 'Test',
        module: 'page.js',
        styles: ['css/page.css'],
        props: {n: 1},
      })
      expect(data.page.module).to.equal('/abecms/plugins/test-script/page.js')
      expect(data.page.styles).to.deep.equal([
        '/abecms/plugins/test-script/css/page.css',
      ])
      expect(data.page.props).to.deep.equal({n: 1})
      expect(data.currentPath).to.equal(req.path)
      expect(data.csrfToken).to.equal('token')
    })

    it('gives the module the user without their password', function () {
      const data = pageData('test-script', req, res, {module: 'page.js'})
      expect(data.page.context).to.deep.equal({
        plugin: {id: 'test-script', base: '/abecms/plugins/test-script/'},
        user: {
          name: 'Ada',
          username: 'ada',
          role: {workflow: 'admin', name: 'Admin'},
        },
      })
    })

    for (const file of [
      '../secret.js',
      'a/../../b.js',
      '/etc/passwd',
      'https://cdn.example/x.js',
      'a\\b.js',
      '',
    ]) {
      it(`refuses the module ${JSON.stringify(file)}`, function () {
        expect(() =>
          pageData('test-script', req, res, {module: file || {}}),
        ).to.throw(/public folder/)
      })
    }

    it('refuses a module from a plugin with no public folder', function () {
      expect(() => pageData('bare', req, res, {module: 'page.js'})).to.throw(
        /no public folder/,
      )
    })

    it('draws a page of plain HTML without a public folder', function () {
      const data = pageData('bare', req, res, {html: '<p>Hi</p>'})
      expect(data.page.html).to.equal('<p>Hi</p>')
      expect(data.page.module).to.equal(null)
    })
  })
})

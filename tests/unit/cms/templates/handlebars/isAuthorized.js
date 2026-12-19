import chai from 'chai'
import sinonChai from 'sinon-chai'
var expect = chai.expect
chai.use(sinonChai)
import sinon from 'sinon'
import fs from 'fs-extra'
import path from 'path'
import bcrypt from 'bcryptjs'
import Cookies from 'cookies'
import {Handlebars} from '../../../../../src/cli/index.js'
import {coreUtils} from '../../../../../src/cli/index.js'
import {config} from '../../../../../src/cli/index.js'
config.set({root: path.join(process.cwd(), 'tests', 'unit', 'fixtures')})

import {User} from '../../../../../src/cli/index.js'
describe('Handlebars.helpers.isAuthorized', function () {
  before(function () {
    config.users.enable = true
    this.fixture = {
      htmlIsAuthorized: fs.readFileSync(
        path.join(
          process.cwd(),
          'tests',
          'unit',
          'fixtures',
          'themes',
          'default',
          'templates',
          'isAuthorized.html',
        ),
        'utf8',
      ),
      htmlIsAuthorizedTrue: fs.readFileSync(
        path.join(
          process.cwd(),
          'tests',
          'unit',
          'fixtures',
          'themes',
          'default',
          'templates',
          'isAuthorizedTrue.html',
        ),
        'utf8',
      ),
      users: JSON.parse(
        fs.readFileSync(
          path.join(
            process.cwd(),
            'tests',
            'unit',
            'fixtures',
            'users',
            'users.json',
          ),
          'utf8',
        ),
      ),
    }
  })

  it('Handlebars.helpers.isAuthorized', function () {
    var template = Handlebars.compile(this.fixture.htmlIsAuthorized)
    var resHtml = template({})
    chai.expect(resHtml).to.be.equal('')

    template = Handlebars.compile(this.fixture.htmlIsAuthorizedTrue)
    resHtml = template({})
    chai.expect(resHtml).to.not.be.equal('')
  })
})

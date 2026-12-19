// The user store is a SQLite file: tests get a throw-away one instead of a
// database inside the fixtures.
const fs = require('fs')
const os = require('os')
const path = require('path')

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'abe-test-users-'))
require('../src/cli').config.users.database = path.join(dir, 'users.sqlite')

exports.mochaHooks = {
  afterAll() {
    require('../src/cli').User.manager.instance.close()
    fs.rmSync(dir, {recursive: true, force: true})
  },
}

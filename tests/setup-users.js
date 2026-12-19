// The user store is a SQLite file: tests get a throw-away one instead of a
// database inside the fixtures.
import fs from 'fs'
import os from 'os'
import path from 'path'

import {config, User} from '../src/cli/index.js'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'abe-test-users-'))
config.users.database = path.join(dir, 'users.sqlite')

export const mochaHooks = {
  afterAll() {
    User.manager.instance.close()
    fs.rmSync(dir, {recursive: true, force: true})
  },
}

// The user store and the shared state are SQLite files: tests get throw-away
// ones instead of databases inside the fixtures.
import fs from 'fs'
import os from 'os'
import path from 'path'

import {config, coreUtils, User} from '../src/cli/index.js'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'abe-test-stores-'))
config.users.database = path.join(dir, 'users.sqlite')
config.shared.database = path.join(dir, 'state.sqlite')

export const mochaHooks = {
  afterAll() {
    User.manager.instance.close()
    coreUtils.shared.close()
    fs.rmSync(dir, {recursive: true, force: true})
  },
}

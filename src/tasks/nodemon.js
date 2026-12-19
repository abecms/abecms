import nodemon from 'nodemon'
import clc from 'cli-color'
// ROOT=/path/to/my/abesite node src/tasks/nodemon.js

nodemon({
  script: import.meta.dirname + '/../../src/server/index.js',
  args: ['--inspect'],
  restartable: 'rs',
  colours: true,
  env: {
    NODE_ENV: 'development',
  },
  ignore: [
    // 'docs/*' //TODO: find out why in dev mode this line uncommented break server reload on file change
  ],
  watch: [
    'src/cli/*',
    'src/hooks/*',
    'src/server/routes/*',
    'src/server/helpers/*',
    'src/server/middlewares/*',
    'src/server/controllers/*',
    'src/server/app.js',
    'src/server/index.js',
    process.env.ROOT + '/scripts/**/**/*.js',
    process.env.ROOT + '/abe.json',
    //process.env.ROOT + '/locales/*',
    process.env.ROOT + '/hooks/**/*.js',
    //process.env.ROOT + '/reference/**/*.json'
  ],
  stdin: true,
  runOnChangeOnly: false,
  verbose: true,
  // 'stdout' refers to the default behaviour of a required nodemon's child,
  // but also includes stderr. If this is false, data is still dispatched via
  // nodemon.on('stdout/stderr')
  stdout: true,
})

nodemon
  .on('start', function () {})
  .on('quit', function () {
    console.log(clc.green('Kill process nodemon'))
    process.exit()
  })
  .on('restart', function (files) {
    console.log('------------------------------------------------------------')
    console.log(clc.green('App restarted due to: '), files[0])
  })

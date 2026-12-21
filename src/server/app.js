import express from 'express'
import https from 'https'
import fs from 'fs'
import session from 'express-session'
import helmet from 'helmet'
import bodyParser from 'body-parser'
import {create as createHandlebars} from 'express-handlebars'
import path from 'path'
import busboy from 'connect-busboy'
import clc from 'cli-color'
import openurl from 'openurl'
import flash from 'connect-flash'
import cookieParser from 'cookie-parser'
import passport from 'passport'
import layouts from 'handlebars-layouts'
import {icon} from './helpers/icons.js'
import {pluginMenu} from './helpers/plugin-menu.js'
import {EventEmitter} from 'events'
import {Server as SocketServer} from 'socket.io'

import {
  config,
  coreUtils,
  abeImport,
  math,
  notEmpty,
  printJson,
  className,
  compileAbe,
  listPage,
  ifIn,
  ifCond,
  isAuthorized,
  moduloIf,
  attrAbe,
  printConfig,
  abeExtend,
  Manager,
  User,
} from '../cli/index.js'

import {
  middleWebsite,
  middleLogin,
  middleCheckCsrf,
  middleIsAuthorized,
  middleLiveReload,
} from './middlewares/index.js'
import {doubleCsrfProtection, attachCsrfToken} from './middlewares/csrf.js'
import {SharedSessionStore} from './middlewares/sessionStore.js'
import csp, {cspNonce} from './middlewares/csp.js'

import getHome from './routes/get-main.js'
import {ensureSecrets, SECRETS_FILE} from '../cli/core/config/secrets.js'

EventEmitter.defaultMaxListeners = 100

var abePort = null

if (config.port) abePort = config.port
if (process.env.PORT) abePort = process.env.PORT

var partialsDir = [
  path.join(import.meta.dirname, 'views/partials/'),
  path.join(config.root, config.custom),
]
var pluginsPartialsDir = abeExtend.plugins.instance.getPartials()
Array.prototype.forEach.call(pluginsPartialsDir, (pluginPartialsDir) => {
  partialsDir.push(pluginPartialsDir)
})

var html = createHandlebars({
  extname: `.${config.files.templates.extension}`,
  helpers: {
    abe: compileAbe,
    listPage: listPage,
    math: math,
    abeImport: abeImport,
    moduloIf: moduloIf,
    notEmpty: notEmpty,
    printJson: printJson,
    className: className,
    attrAbe: attrAbe,
    printConfig: printConfig,
    ifIn: ifIn,
    ifCond: ifCond,
    isAuthorized: isAuthorized,
    cspNonce: cspNonce,
    // a value as JSON, for a data-props attribute: {{json value}} escapes it
    json: (value) => JSON.stringify(value ?? null),
    icon: icon,
    pluginMenu: pluginMenu,
  },
  partialsDir: partialsDir,
})

var handlebars = html.handlebars

// I register the layout plugin
handlebars.registerHelper(layouts(handlebars))
// for the templates the routes compile themselves
handlebars.registerHelper('cspNonce', cspNonce)
handlebars.registerHelper('json', (value) => JSON.stringify(value ?? null))
handlebars.registerHelper('icon', icon)
handlebars.registerHelper('pluginMenu', pluginMenu)

// I load the partials in Handlebars for the layout plugin
var partials = path.join(import.meta.dirname, 'views/partials/')
partialsDir.forEach(function (pathDir) {
  fs.readdirSync(partials).forEach(function (file) {
    var source = fs.readFileSync(partials + file, 'utf8')
    var partial = /(.+)\.html/.exec(file).pop()

    handlebars.registerPartial(partial, source)
  })
})

var opts = {}
if (coreUtils.file.exist(path.join(config.root, 'cert.pem'))) {
  opts = {
    key: fs.readFileSync(path.join(config.root, 'key.pem')),
    cert: fs.readFileSync(path.join(config.root, 'cert.pem')),
  }
}

var app = express(opts)
var server

// Instantiate Singleton Manager (which lists all blog files)
const managerReady = Manager.instance.init()

// Session/CSRF and JWT secrets: environment, then abe.json, then a random
// secret kept in the site root. The old hard-coded defaults are refused.
const secretsOrigin = ensureSecrets(config)
if (Object.values(secretsOrigin).includes('file')) {
  console.log(
    clc.yellow('[ Info ]'),
    `secrets kept in ${SECRETS_FILE} (keep it out of version control)`,
  )
}
if (!config.users.enable) {
  console.log(
    clc.red('[ Warning ]'),
    'users.enable is false: the back office has no login, anyone who reaches this server can edit and publish the site.',
  )
}
// a first start imports users.json or creates the first admin now, so that
// its password is in the log before anyone tries to log in
User.manager.instance.open()
app.set('config', config.getConfigByWebsite())

app.use(flash())
app.use(cookieParser())
app.use(
  session({
    name: 'sessionId',
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: true,
    cookie: {secure: config.cookie.secure},
    proxy: true,
    // shared by every instance of the site, unlike the default MemoryStore
    store: new SharedSessionStore(),
  }),
)
// rebuild the caches another instance has changed (one SQLite read)
app.use((req, res, next) => {
  Manager.instance.sync().then(() => next(), next)
})
app.use(passport.initialize())
app.use(passport.session())
app.use(
  bodyParser.urlencoded({limit: '10mb', extended: true, parameterLimit: 5000}),
)
app.use(bodyParser.json({limit: '10mb'}))
app.use(doubleCsrfProtection)
app.use(attachCsrfToken)

if (config.security === true) {
  app.use(helmet())
  app.use(
    helmet.contentSecurityPolicy({
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"].concat(config.csp.scriptSrc),
        styleSrc: ["'self'", "'unsafe-inline'"].concat(config.csp.styleSrc),
        imgSrc: ["'self'", 'data:'].concat(config.csp.imgSrc),
        childSrc: ["'self'"].concat(config.csp.childSrc),
        frameAncestors: ["'self'"].concat(config.csp.frameAncestors),
        mediaSrc: ["'self'"].concat(config.csp.mediaSrc),
        fontSrc: ["'self'"].concat(config.csp.fontSrc),
        connectSrc: ["'self'"].concat(config.csp.connectSrc),
        sandbox: [
          'allow-same-origin',
          'allow-scripts',
          'allow-modals',
          'allow-popups',
          'allow-forms',
        ],
        reportUri: '/report-violation',
        objectSrc: ["'none'"],
      },
      reportOnly: false,
    }),
  )
}

// after helmet: the back office policy replaces helmet's on /abe
app.use(csp)

var port = abePort !== null ? abePort : 3000
port = abeExtend.hooks.instance.trigger('beforeExpress', port)

app.set('views', path.join(import.meta.dirname, '/views'))
app.engine('.html', html.engine)
app.set('view engine', '.html')

app.locals.layout = false

app.use(middleCheckCsrf)
app.use(middleIsAuthorized)
app.use(middleLogin)
app.use(middleWebsite)
if (process.env.NODE_ENV === 'development') {
  Manager.instance.initDev()
  process.on('uncaughtException', function (err) {
    // We need to trap this error which is sent on websocket client connection
    if (err.code !== 'ECONNRESET') {
      throw err
    }
  })
  app.use(middleLiveReload)
}

app.use(express.static(import.meta.dirname + '/public'))

// menu-addons.html is no longer read: say so, plugins declare their menu
// entries in their abe.json
abeExtend.plugins.instance.getMenuAddons().forEach((file) => {
  console.log(
    clc.yellow('[ abe ]'),
    `${file} is no longer read:`,
    "declare the menu entries in the plugin's abe.json (docs/plugins.md)",
  )
})

// each plugin's public folder, at /abecms/plugins/<id>/: behind the login,
// like the rest of /abecms
abeExtend.plugins.instance.getPublicDirs().forEach((plugin) => {
  app.use(
    `/abecms/plugins/${plugin.id}`,
    express.static(plugin.dir, {index: false, dotfiles: 'ignore'}),
  )
})

app.use(function (req, res, next) {
  res.header('Access-Control-Allow-Origin', '*')
  res.header(
    'Access-Control-Allow-Headers',
    'Origin, X-Access-Token, X-Requested-With, Content-Type, Accept',
  )
  next()
})

let publish = Manager.instance.pathPublish
app.use(express.static(publish))

if (coreUtils.file.exist(Manager.instance.pathPartials)) {
  app.use(express.static(Manager.instance.pathPartials))
}

if (config.custom !== '') {
  if (coreUtils.file.exist(path.join(config.root, config.custom))) {
    app.use(express.static(path.join(config.root, config.custom)))
  }
}

var pluginsPartials = abeExtend.plugins.instance.getPartials()
Array.prototype.forEach.call(pluginsPartials, (pluginPartials) => {
  app.use(express.static(pluginPartials))
})

app.use(express.static(import.meta.dirname + '/node_modules/handlebars/dist'))
app.use(
  busboy({
    limits: {
      fileSize: config.upload.fileSizelimit,
    },
  }),
)

abeExtend.hooks.instance.trigger('afterExpress', app, express)

// loaded here, once config.root and the plugins are set up
const {default: routes} = await import('./routes/index.js')
app.use(routes)

// This static path is mandatory for relative path to statics in templates
app.use('/abe/editor', express.static(publish))
app.use('/abe/page', express.static(publish))
app.get('/abe*', getHome)

function onError(error) {
  if (error.syscall !== 'listen') throw error

  var bind = typeof port === 'string' ? 'Pipe ' + port : 'Port ' + port

  switch (error.code) {
    case 'EACCES':
      console.error(bind + ' requires elevated privileges')
      process.exit(1)
      break
    case 'EADDRINUSE':
      console.error(bind + ' is already in use')
      process.exit(1)
      break
    default:
      throw error
  }
}

var cleanup = function () {
  server.close(function () {
    console.log('Closed out remaining connections.')
    process.exit()
  })

  setTimeout(function () {
    console.log('Could not close connections in time, forcing shut down')
    process.exit(1)
  }, 10 * 1000)
}

process.on('SIGINT', cleanup)
process.on('SIGTERM', cleanup)

function startServer() {
  // if served through pm2 with sockets
  if (fs.existsSync(port) && fs.lstatSync(port).isSocket()) {
    fs.unlink(port)
  }

  if (coreUtils.file.exist(path.join(config.root, 'cert.pem'))) {
    server = https.createServer(opts, app)
    server.listen(port, function () {
      console.log(clc.green(`\nserver running at https://localhost:${port}/`))
      if (process.env.OPENURL) openurl.open(`https://localhost:${port}/abe/`)
    })
  } else {
    server = app.listen(port, function () {
      console.log(clc.green(`\nserver running at http://localhost:${port}/`))
      if (process.env.OPENURL) openurl.open(`http://localhost:${port}/abe/`)
    })
  }

  if (config.websocket.active === true) {
    const io = new SocketServer(server)
    app.use(function (request, response, next) {
      request.io = io
      next()
    })
  }

  server.on('error', onError)
}

managerReady.then(startServer).catch((error) => {
  console.error(clc.red('Manager initialization failed'))
  console.error(error)
  process.exit(1)
})

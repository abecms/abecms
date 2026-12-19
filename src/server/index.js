import {mongo, config} from '../cli/index.js'

if (config.database && config.database.type == 'mongo') {
  mongo.connectToServer(function (err) {
    if (err) {
      console.error(err)
      console.error('Mongo failed to connect')
      return process.exit(1)
    }
    console.log('Mongo DB connected !')
    import('./app.js')
  })
} else {
  await import('./app.js')
}

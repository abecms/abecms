import process from 'child_process'
import fs from 'fs'

import {config, abeExtend, Manager} from '../index.js'

function prepend(value, array) {
  var newArray = array.slice(0)
  newArray.unshift(value)
  return newArray
}

var abeProcess = function (name, args = [], callback) {
  args = prepend(`ABE_WEBSITE=${config.root}`, args)
  args = prepend(`ABECMS_PATH=${import.meta.dirname}/../..`, args)

  // one run at a time for the site, whatever the instance
  if (!Manager.instance.addProcess(name)) {
    return false
  }

  var proc
  var file = `${import.meta.dirname}/../../cli/process/${name}.js`
  try {
    var stats = fs.statSync(file)
    if (stats.isFile()) {
      proc = process.fork(file, args)
    }
  } catch (err) {
    try {
      file = abeExtend.plugins.instance.getProcess(name)
      stats = fs.statSync(file)
      if (stats.isFile()) {
        proc = process.fork(file, args)
      }
    } catch (err) {
      Manager.instance.removeProcess(name)
      console.log(
        `Manager.instance.addProcess : process fork failed on ${import.meta.dirname}/../../cli/process/${name}.js`,
      )
    }
  }

  if (typeof proc !== 'undefined' && proc !== null) {
    // released even when the process dies without its exit message
    proc.on('exit', () => Manager.instance.removeProcess(name))
    proc.on('message', function (data) {
      var data = JSON.parse(data)
      callback(data)
      if (data.msg == 'exit') {
        Manager.instance.removeProcess(name)
        proc.kill()
      }
    })
    return true
  }

  return false
}

export default abeProcess

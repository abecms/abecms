import fs from 'fs-extra'
import crypto from 'crypto'
import path from 'path'

import {coreUtils, config, Handlebars, User} from '../../../../cli/index.js'

function showHtml(res, req, info) {
  var resHtml = ''
  var page = path.join(
    import.meta.dirname + '/../../../views/users/forgot.html',
  )
  if (coreUtils.file.exist(page)) {
    resHtml = fs.readFileSync(page, 'utf8')
  }

  var template = Handlebars.compile(resHtml)

  var tmp = template({
    csrfToken: res.locals.csrfToken,
    config: JSON.stringify(config),
    express: {
      req: req,
      res: res,
    },
    token: req.query.token,
    info: info,
  })

  return res.send(tmp)
}

// Same answer whether the email exists or not: no account enumeration.
const SENT_MESSAGE =
  'If an account uses this email, a link to reset its password has been sent.'

// Base URL of the reset link: the configured site URL, so that a forged Host
// header cannot send users to another site.
function baseUrl(req) {
  if (typeof config.siteUrl === 'string' && config.siteUrl !== '') {
    return config.siteUrl.replace(/\/$/, '')
  }
  return req.protocol + '://' + req.get('Host')
}

var route = function route(req, res) {
  var email = req.method === 'POST' && req.body ? req.body.email : null
  if (typeof email === 'string' && email !== '') {
    User.utils.findByEmail(email, function (err, user) {
      if (err || !user) {
        return showHtml(res, req, SENT_MESSAGE)
      }

      crypto.randomBytes(32, function (err, buf) {
        if (err) return showHtml(res, req, SENT_MESSAGE)
        var resetPasswordToken = buf.toString('hex')
        var forgotExpire = config.users.forgotExpire || 60

        User.operations.update({
          id: user.id,
          resetPasswordToken: resetPasswordToken,
          resetPasswordExpires: Date.now() + forgotExpire * 60 * 1000,
        })

        var requestedUrl =
          baseUrl(req) + '/abe/users/reset?token=' + resetPasswordToken

        var emailConf = config.users.email
        html = emailConf.html || ''

        if (
          typeof emailConf.templateHtml !== 'undefined' &&
          emailConf.templateHtml !== null
        ) {
          var fileHtml = path.join(config.root, emailConf.templateHtml)
          if (coreUtils.file.exist(fileHtml)) {
            html = fs.readFileSync(fileHtml, 'utf8')
          }
        }

        var template = Handlebars.compile(html)

        html = template({
          express: {
            req: req,
            res: res,
          },
          forgotUrl: requestedUrl,
          siteUrl: baseUrl(req),
          user: user,
        })

        var from = emailConf.from
        var to = user.email
        var subject = emailConf.subject
        var text = emailConf.text.replace(/\{\{forgotUrl\}\}/g, requestedUrl)
        var html = html.replace(/\{\{forgotUrl\}\}/g, requestedUrl)

        coreUtils.mail.send(from, to, subject, text, html)
        showHtml(res, req, SENT_MESSAGE)
      })
    })
  } else {
    showHtml(res, req, req.flash('info'))
  }
}

export default route

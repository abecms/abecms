import fs from 'fs-extra'
import path from 'path'

import {coreUtils, Handlebars, config, User} from '../../../../cli/index.js'

var route = function (req, res) {
  var resHtml = ''
  var page
  var template
  var tmp
  if (
    typeof req.body.token !== 'undefined' &&
    req.body.token !== null &&
    typeof req.body.password !== 'undefined' &&
    req.body.password !== null &&
    typeof req.body['repeat-password'] !== 'undefined' &&
    req.body['repeat-password'] !== null
  ) {
    if (req.body.password !== req.body['repeat-password']) {
      page = path.join(import.meta.dirname + '/../../../views/users/reset.html')
      if (coreUtils.file.exist(page)) {
        resHtml = fs.readFileSync(page, 'utf8')
      }

      template = Handlebars.compile(resHtml)

      tmp = template({
        csrfToken: res.locals.csrfToken,
        config: JSON.stringify(config),
        express: {
          req: req,
          res: res,
        },
        token: req.body.token,
        info: 'Emails are not the same',
      })

      return res.send(tmp)
    }
    User.utils.findByResetPasswordToken(
      req.body.token,
      function (err, userToReset) {
        var msg = ''
        if (err) {
          msg = 'Error'
        } else if (typeof userToReset === 'undefined' || userToReset === null) {
          msg = 'Invalid token'
        } else {
          if (!(userToReset.resetPasswordExpires > Date.now())) {
            msg = 'Token expired'
          }
        }
        if (msg !== '') {
          page = path.join(
            import.meta.dirname + '/../../../views/users/reset.html',
          )
          if (coreUtils.file.exist(page)) {
            resHtml = fs.readFileSync(page, 'utf8')
          }

          template = Handlebars.compile(resHtml)

          tmp = template({
            csrfToken: res.locals.csrfToken,
            config: JSON.stringify(config),
            express: {
              req: req,
              res: res,
            },
            token: req.body.token,
            info: msg,
          })

          return res.send(tmp)
        }

        userToReset.password = req.body.password
        var resUpdatePassword = User.operations.updatePassword(
          userToReset,
          req.body.password,
        )
        if (resUpdatePassword.success === 1) {
          // a reset link works once
          User.operations.update({
            id: userToReset.id,
            resetPasswordToken: null,
            resetPasswordExpires: null,
          })
          var login = config.users.login
          res.redirect(login)
        } else {
          page = path.join(
            import.meta.dirname + '/../../../views/users/reset.html',
          )
          if (coreUtils.file.exist(page)) {
            resHtml = fs.readFileSync(page, 'utf8')
          }

          template = Handlebars.compile(resHtml)

          tmp = template({
            csrfToken: res.locals.csrfToken,
            config: JSON.stringify(config),
            express: {
              req: req,
              res: res,
            },
            token: req.body.token,
            info: resUpdatePassword.message,
          })

          return res.send(tmp)
        }
      },
    )
  } else if (typeof req.body.token !== 'undefined' && req.body.token !== null) {
    res.redirect('/abe/users/reset?token=' + encodeURIComponent(req.body.token))
  } else {
    res.redirect('/abe/users/forgot')
  }
}

export default route

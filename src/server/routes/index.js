import getMain from './get-main.js'
import postListUrlSave from './post-list-url-save.js'
import getListUrl from './get-list-url.js'
import getListWorkflow from './get-list-workflow.js'
import getListHooks from './get-list-hooks.js'
import getPage from './get-page.js'
import postPage from './post-page.js'
import getGeneratePost from './get-generate-posts.js'
import postSaveConfig from './post-save-config.js'
import postUpload from './post-upload.js'
import postSqlRequest from './post-sql-request.js'
import postReference from './post-reference.js'
import getReference from './get-reference.js'
import postStructure from './post-structure.js'
import getStructure from './get-structure.js'
import getPaginate from './get-paginate.js'
import getThumbs from './get-thumbs.js'
import getImage from './get-image.js'
import getThemes from './get-themes.js'
import getBuildTemplate from './get-build-template.js'
import postBuildTemplate from './post-build-template.js'
import postThemes from './post-themes.js'
import * as users from './users/index.js'
import * as operations from './operations/index.js'
import * as rest from './rest/index.js'

import express from 'express'
import * as abe from '../../cli/index.js'

import {abeExtend, Handlebars, config, User} from '../../cli/index.js'
import {createRequire} from 'module'
const require = createRequire(import.meta.url)

var router = express.Router()
abeExtend.hooks.instance.trigger('afterHandlebarsHelpers', Handlebars)
abeExtend.hooks.instance.trigger('beforeAddRoute', router)

// User management is reserved to the roles listed in config.users.manage.
function requireUserManager(req, res, next) {
  if (!config.users.enable || User.utils.canManageUsers(res.user)) return next()
  res.status(403).json({success: 0, message: 'Not authorized !'})
}

router.get('/abe/rest/posts*', rest.posts)
router.get('/abe/rest/post*', rest.post)
router.get('/abe/rest/activity-stream', rest.activityStream)
router.post('/abe/rest/authenticate', rest.authenticate)

router.get('/abe/users/forgot', users.getForgot)
router.post('/abe/users/forgot', users.getForgot)
router.get('/abe/users/list', requireUserManager, users.getList)
router.get('/abe/users/login', users.getLogin)
router.get('/abe/users/logout', users.getLogout)
router.get('/abe/users/reset', users.getReset)
router.get('/abe/users/profile', users.getProfile)
router.post('/abe/users/activate', requireUserManager, users.postActivate)
router.post('/abe/users/add', requireUserManager, users.postAdd)
router.post('/abe/users/deactivate', requireUserManager, users.postDeactivate)
router.post('/abe/users/login', users.postLogin)
router.post('/abe/users/remove', requireUserManager, users.postRemove)
router.post('/abe/users/reset', users.postReset)
router.post('/abe/users/update', requireUserManager, users.postUpdate)
router.post('/abe/users/profile', users.postProfile)
router.post('/abe/users/save-search', users.postSaveSearch)
router.post('/abe/users/remove-search', users.postRemoveSearch)

router.get('/abe/paginate', getPaginate)
router.post('/abe/sql-request*', postSqlRequest)
router.post('/abe/page/*', postPage)
router.get('/abe/page/*', getPage)
// GET streams the progress (EventSource), POST starts a generation
router.get('/abe/generate-posts', getGeneratePost)
router.post('/abe/generate-posts', getGeneratePost)
router.post('/abe/save-config', postSaveConfig)
router.get('/abe/reference', getReference)
router.get('/abe/structure', getStructure)
router.get('/abe/thumbs/*', getThumbs)
router.get('/abe/image/*', getImage)
router.post('/abe/upload/*', postUpload)
router.post('/abe/reference/*', postReference)
router.post('/abe/structure/*', postStructure)
router.get('/abe/editor*', getMain)
router.post('/abe/list-url/save*', postListUrlSave)
router.get('/abe/themes', getThemes)
router.post('/abe/themes', postThemes)
router.get('/abe/build-template', getBuildTemplate)
router.post('/abe/build-template', postBuildTemplate)

router.get('/abe/list-workflow*', function (req, res, next) {
  getListWorkflow(router, req, res, next)
})
router.get('/abe/list-url*', function (req, res, next) {
  getListUrl(router, req, res, next)
})
router.get('/abe/list-hooks*', getListHooks)

/**
 * Operations
 * - create : create a post
 * - update : update a post, changing its name (or path or template)
 * - delete : delete a post
 * - duplicate : duplicate a revision
 * - reject : reject a workflow step (else but the publish)
 * - unpublish : unpublish a published post (=== reject a published post)
 * - submit : submit a workflow step (including draft and publish)
 * - edit : save a post keeping it in its status
 */

router.post('/abe/operations/create*', operations.postCreate)
router.post('/abe/operations/duplicate*', operations.postDuplicate)
router.post('/abe/operations/update*', operations.postUpdate)

var workflows = config.users.workflow
Array.prototype.forEach.call(workflows, (workflow) => {
  router.post(`/abe/operations/delete/${workflow}*`, operations.getDelete)

  if (workflow != 'draft' && workflow != 'publish') {
    router.post(`/abe/operations/reject/${workflow}*`, operations.postReject)
  } else if (workflow == 'publish') {
    router.post('/abe/operations/unpublish*', operations.getUnpublish)
  }

  router.post(`/abe/operations/submit/${workflow}*`, operations.postSubmit)
  router.post(`/abe/operations/edit/${workflow}*`, operations.postEdit)
})

var routes = abeExtend.plugins.instance.getRoutes()
Array.prototype.forEach.call(routes, (route) => {
  if (typeof route.get !== 'undefined' && route.get !== null) {
    Array.prototype.forEach.call(route.get, (routeGet) => {
      try {
        var pluginRoot = require(routeGet.path)
        if (typeof pluginRoot.default === 'object') {
          if (typeof pluginRoot.middleware === 'function') {
            router.get(
              routeGet.routePath,
              pluginRoot.middleware,
              pluginRoot.default,
            )
          } else {
            router.get(routeGet.routePath, pluginRoot.default)
          }
        } else {
          if (typeof pluginRoot.middleware === 'function') {
            router.get(
              routeGet.routePath,
              pluginRoot.middleware,
              (req, res, next) => {
                pluginRoot.default(req, res, next, abe)
              },
            )
          } else {
            router.get(routeGet.routePath, (req, res, next) => {
              pluginRoot.default(req, res, next, abe)
            })
          }
        }
      } catch (e) {
        // statements
        console.log(e)
      }
    })
  }
  if (typeof route.post !== 'undefined' && route.post !== null) {
    Array.prototype.forEach.call(route.post, (routePost) => {
      //console.log(routePost.path)
      try {
        var pluginRoot = require(routePost.path)
        if (typeof pluginRoot.default === 'object') {
          if (typeof pluginRoot.middleware === 'function') {
            router.post(
              routePost.routePath,
              pluginRoot.middleware,
              pluginRoot.default,
            )
          } else {
            router.post(routePost.routePath, pluginRoot.default)
          }
        } else {
          if (typeof pluginRoot.middleware === 'function') {
            router.post(
              routePost.routePath,
              pluginRoot.middleware,
              (req, res, next) => {
                pluginRoot.default(req, res, next, abe)
              },
            )
          } else {
            router.post(routePost.routePath, (req, res, next) => {
              pluginRoot.default(req, res, next, abe)
            })
          }
        }
      } catch (e) {
        // statements
        console.log(e)
      }
    })
  }
})

abeExtend.hooks.instance.trigger('afterAddRoute', router)

export default router

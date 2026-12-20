import fs from 'fs'
import slug from 'slugify'
import sharp from 'sharp'
import * as smartcrop from './smartcrop.js'
import path from 'path'

import {abeExtend, coreUtils, cmsData, config, Manager} from '../../index.js'

export function cropAndSaveFile(imageSize, file, newFile) {
  var p = new Promise((resolve) => {
    smartcrop
      .crop(file, {
        width: parseInt(imageSize[0], 10),
        height: parseInt(imageSize[1], 10),
      })
      .then(function (result) {
        var crop = result.topCrop
        return sharp(file)
          .extract({
            left: crop.x,
            top: crop.y,
            width: crop.width,
            height: crop.height,
          })
          .toFile(newFile)
      })
      .then(function () {
        resolve()
      })
      .catch(function (err) {
        console.error(err)
        resolve()
      })
  })
  return p
}

export function cropAndSaveFiles(images, file, resp) {
  var length = images.length
  var cropedImage = 0
  resp.thumbs = []
  var p = new Promise((resolve) => {
    for (var i = 0; i < length; i++) {
      let image = images[i]
      let ext = path.extname(file)
      let newFile = file.replace(ext, `_${images[i]}${ext}`)
      resp.thumbs.push({
        name: newFile.replace(Manager.instance.pathPublish, ''),
        size: image,
      })

      let splitedImage = image.split('x')
      let newWidth = null
      let newHeight = null

      if (splitedImage[0] != null && splitedImage[0] != '')
        newWidth = parseInt(image.split('x')[0], 10)
      if (splitedImage[1] != null && splitedImage[1] != '')
        newHeight = parseInt(image.split('x')[1], 10)

      sharp(file)
        .metadata()
        .then(function (metadata) {
          var originalWidth = metadata.width
          var originalHeight = metadata.height
          var ratio = (originalWidth * newHeight) / newWidth
          if (newWidth === null || newHeight === null) {
            var resizeOptions = {}
            if (newWidth != null) resizeOptions.width = newWidth
            if (newHeight != null) resizeOptions.height = newHeight
            return sharp(file).resize(resizeOptions).toFile(newFile)
          } else if (
            parseInt(ratio - 1, 10) <= parseInt(originalHeight, 10) &&
            parseInt(ratio + 1, 10) >= parseInt(originalHeight, 10)
          ) {
            return sharp(file)
              .resize({
                width: parseInt(image.split('x')[0], 10),
                height: parseInt(image.split('x')[1], 10),
              })
              .toFile(newFile)
          }

          return cropAndSaveFile(image.split('x'), file, newFile)
        })
        .then(function () {
          if (++cropedImage === length) {
            resolve(resp)
          }
        })
        .catch(function (err) {
          console.log(err)
        })
    }
  })

  return p
}

export const generateThumbnail = async (file) => {
  var ext = path.extname(file).toLowerCase()
  var thumbFileName = file.replace(ext, `_thumb${ext}`)
  var thumbFileNameRelative = thumbFileName.replace(
    Manager.instance.pathPublish,
    '',
  )
  var p = new Promise((resolve) => {
    var cropThumb = cropAndSaveFile([250, 250], file, thumbFileName)
    cropThumb.then(function () {
      resolve({thumb: thumbFileNameRelative})
    })
  })

  return p
}

export function saveFile(req) {
  var p = new Promise((resolve) => {
    const keepName = req.query.keepName === 'true'
    var resp = {success: 1}
    var filePath
    req.pipe(req.busboy)
    // busboy 1.x: (fieldname, stream, {filename, encoding, mimeType})
    req.busboy.on('file', function (fieldname, file, info) {
      var filename = path.basename(String((info && info.filename) || ''))
      var mimetype = info && info.mimeType
      var ext = path.extname(filename).toLowerCase()
      var slug = createMediaSlug(filename, ext, keepName)
      var mediaType = getMediaType(ext)

      var folderFilePath = createMediaFolder(mediaType)
      var hasSentHeader = false
      var folderWebPath = '/' + config.upload.image
      if (config.upload[mediaType] != null) {
        folderWebPath = '/' + config.upload[mediaType]
      }

      filePath = path.posix.join(folderFilePath, slug)
      resp['filePath'] = path.posix.join('/' + folderWebPath, slug)

      file.on('limit', function () {
        hasSentHeader = true
        file.resume()
        resolve({error: 1, response: 'file is too big'})
        return
      })

      var isValid = isValidMedia(mimetype, ext)
      if (isValid.error) {
        hasSentHeader = true
        file.resume()
        resolve({error: 1, response: isValid.error})
        return
      }

      var fstream = fs.createWriteStream(filePath)
      fstream.on('finish', async () => {
        if (hasSentHeader) {
          fs.rmSync(filePath, {force: true})
          return
        }
        // the content must be what the extension says, whatever the
        // client-supplied mime type
        if (!hasExpectedSignature(filePath, ext)) {
          fs.rmSync(filePath, {force: true})
          resolve({
            error: 1,
            response: ext + ' content does not match its type',
          })
          return
        }
        if (mediaType === 'image') {
          const thumbResp = await generateThumbnail(filePath)
          resp.thumbnail = /^win/.test(process.platform)
            ? thumbResp.thumb.replace(/\\/g, '/')
            : thumbResp.thumb

          resp = abeExtend.hooks.instance.trigger('afterSaveImage', resp, req)
          var sizes = thumbSizesOf(req)
          if (sizes) {
            var thumbsSizes = sizes
              .replace(/\s/g, '')
              .split(',')
              .filter(isValidThumbSize)
              .slice(0, MAX_THUMBS)
            cropAndSaveFiles(thumbsSizes, filePath, resp).then(function (resp) {
              if (/^win/.test(process.platform)) {
                for (var i = 0; i < resp.thumbs.length; i++) {
                  resp.thumbs[i].name = resp.thumbs[i].name.replace(/\\/g, '/')
                }
              }
              resolve(resp)
            })
          } else resolve(resp)
        } else {
          resolve(resp)
        }
      })
      file.pipe(fstream)
    })
  })

  return p
}

/**
 * The thumbnail sizes asked with an upload: `sizes=300x200,100` (the React
 * form), or the data-size of the field's HTML in `input` (the classic form).
 */
export function thumbSizesOf(req) {
  var query = (req && req.query) || {}
  if (typeof query.sizes === 'string' && query.sizes !== '') return query.sizes
  if (
    typeof query.input === 'string' &&
    query.input.indexOf('data-size') > -1
  ) {
    return cmsData.regex.getAttr(query.input, 'data-size')
  }
  return null
}

const MAX_THUMBS = 10
const MAX_THUMB_SIDE = 4000

/**
 * A thumbnail size from data-size: `W`, `xH` or `WxH`, each side at most
 * 4000 pixels.
 */
export function isValidThumbSize(size) {
  var m = /^(\d{1,4})?x?(\d{1,4})?$/.exec(size)
  if (!m || (m[1] == null && m[2] == null)) return false
  return [m[1], m[2]].every(
    (side) => side == null || (+side > 0 && +side <= MAX_THUMB_SIDE),
  )
}

// First bytes of each accepted binary format.
const SIGNATURES = {
  '.jpg': [[0xff, 0xd8, 0xff]],
  '.jpeg': [[0xff, 0xd8, 0xff]],
  '.png': [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  '.gif': [[0x47, 0x49, 0x46, 0x38]],
  '.webp': [[0x52, 0x49, 0x46, 0x46]],
  '.pdf': [[0x25, 0x50, 0x44, 0x46]],
}

/**
 * Whether a saved file starts with the signature of its extension. Formats
 * without a known signature are accepted; mp4 is checked on its `ftyp` box.
 */
export function hasExpectedSignature(file, ext) {
  var fd
  try {
    fd = fs.openSync(file, 'r')
    var head = Buffer.alloc(12)
    var read = fs.readSync(fd, head, 0, 12, 0)
    if (ext === '.mp4' || ext === '.mov') {
      return read >= 8 && head.toString('latin1', 4, 8) === 'ftyp'
    }
    var expected = SIGNATURES[ext]
    if (expected == null) return true
    return expected.some(
      (sig) => read >= sig.length && sig.every((b, i) => head[i] === b),
    )
  } catch {
    return false
  } finally {
    if (fd != null) fs.closeSync(fd)
  }
}

export function isValidMedia(mimetype, ext) {
  var allowedExtensions = config.upload.extensions
  var allowedMimetypes = config.upload.mimetypes

  var error = false
  if (allowedMimetypes.indexOf(mimetype) < 0)
    error = ext + ' is not an authorized mimetype'
  else if (allowedExtensions.indexOf(ext) < 0)
    error = ext + ' is not an authorized extension'

  return {error: error}
}

export function getMediaType(ext) {
  let type = 'document'

  if (/\.(jpg|jpeg|png|gif|svg|webp)/.test(ext)) {
    type = 'image'
  } else if (/\.(mov|avi|mp4)/.test(ext)) {
    type = 'video'
  } else if (/\.(mp3|wav)/.test(ext)) {
    type = 'sound'
  }

  return type
}

export function createMediaSlug(filename, ext, keepName = false) {
  const filenameNoExt = path.basename(filename, ext)
  if (!keepName) {
    return `${slug(filenameNoExt.toLowerCase(), {remove: /[$*+~.()'"!\:@§^,;]/g})}-${coreUtils.random.generateUniqueIdentifier(2)}${ext}`
  }

  // keep the name, but never a directory part or a character that could
  // change the path
  const safe = filenameNoExt
    .replace(/[^A-Za-z0-9._-]/g, '-')
    .replace(/^\.+/, '')
  return `${safe || 'file'}${ext}`
}

export function createMediaFolder(mediaType) {
  var folderWebPath = '/' + config.upload.image
  if (config.upload[mediaType] != null) {
    folderWebPath = '/' + config.upload[mediaType]
  }
  folderWebPath = abeExtend.hooks.instance.trigger(
    'beforeSaveImage',
    folderWebPath,
  )
  var folderFilePath = path.join(Manager.instance.pathPublish, folderWebPath)
  fs.mkdirSync(folderFilePath, {recursive: true})

  return folderFilePath
}

export function getThumbsList() {
  var thumbsList = []
  var pathToThumbs = path.join(
    Manager.instance.pathPublish,
    config.upload.image,
  )
  var files = coreUtils.file.getFilesSync(pathToThumbs, true)
  Array.prototype.forEach.call(files, (pathFile) => {
    pathFile = pathFile.replace(Manager.instance.pathPublish, '')
    if (pathFile.indexOf('_thumb.') > -1) {
      thumbsList.push({
        originalFile: pathFile.replace('_thumb.', '.'),
        thumbFile: pathFile,
      })
    }
  })

  return thumbsList
}

export function getAssociatedImageFileFromThumb(name) {
  var rexMatchImageName = /_(thumb|\d+x\d+)\./
  name = path.join(path.sep, name)
  var originalName = path.join(path.sep, name.replace(rexMatchImageName, '.'))
  var imageList = {
    thumbFile: name,
    originalFile: originalName,
    thumbs: [],
  }
  var pathThumb = name.split('/')
  pathThumb.pop()
  pathThumb = path.join(Manager.instance.pathPublish, pathThumb.join('/'))

  var files = coreUtils.file.getFilesSync(pathThumb, true)
  Array.prototype.forEach.call(files, (pathFile) => {
    pathFile = pathFile.replace(Manager.instance.pathPublish, '')
    if (
      pathFile !== originalName &&
      pathFile !== name &&
      pathFile.replace(rexMatchImageName, '.') === originalName
    ) {
      imageList.thumbs.push(pathFile)
    }
  })

  return imageList
}

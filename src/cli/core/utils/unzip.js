// @ts-check
import fs from 'fs'
import path from 'path'
import yauzl from 'yauzl'

const S_IFMT = 0o170000
const S_IFLNK = 0o120000

/**
 * Extracts a zip archive into `dir`. Every entry must stay inside `dir`:
 * absolute paths, `..` segments and symbolic links are refused, as are
 * archives above `maxEntries` entries or `maxBytes` uncompressed bytes.
 */
export function extract(
  zipPath,
  dir,
  {maxEntries = 10000, maxBytes = 500 * 1024 * 1024} = {},
) {
  const root = path.resolve(dir)
  return /** @type {Promise<void>} */ (
    new Promise((resolve, reject) => {
      yauzl.open(zipPath, {lazyEntries: true}, (err, zip) => {
        if (err) return reject(err)
        let entries = 0
        let bytes = 0
        const fail = (error) => {
          zip.close()
          reject(error)
        }

        zip.on('error', reject)
        zip.on('end', () => resolve())
        zip.on('entry', (entry) => {
          entries += 1
          bytes += entry.uncompressedSize
          if (entries > maxEntries || bytes > maxBytes) {
            return fail(new Error('archive too large'))
          }
          const mode = (entry.externalFileAttributes >>> 16) & 0xffff
          if ((mode & S_IFMT) === S_IFLNK) {
            return fail(new Error(`symbolic link refused: ${entry.fileName}`))
          }
          const target = path.resolve(root, entry.fileName)
          if (target !== root && !target.startsWith(root + path.sep)) {
            return fail(
              new Error(`entry outside the folder: ${entry.fileName}`),
            )
          }

          if (/\/$/.test(entry.fileName)) {
            fs.mkdirSync(target, {recursive: true})
            return zip.readEntry()
          }
          fs.mkdirSync(path.dirname(target), {recursive: true})
          zip.openReadStream(entry, (streamErr, stream) => {
            if (streamErr) return fail(streamErr)
            const out = fs.createWriteStream(target, {mode: 0o644})
            stream.on('error', fail)
            out.on('error', fail)
            out.on('finish', () => zip.readEntry())
            stream.pipe(out)
          })
        })
        zip.readEntry()
      })
    })
  )
}

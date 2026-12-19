import path from 'path'
import fse from 'fs-extra'
import mkdirp from 'mkdirp'
import extract from 'extract-zip'

import {config, cmsTemplates, coreUtils} from '../../'

export function getThemeInfos() {
  var pathToTheme = path.join(
    config.root,
    config.themes.path,
    config.themes.name,
  )

  var p = new Promise((resolve) => {
    fse.readJson(path.join(pathToTheme, 'theme.json'), (err, json) => {
      // if (err) console.error(err)
      var json = json || {theme: {}}
      resolve(json.theme)
    })
  }).catch(function (e) {
    console.error(e)
  })

  return p
}

export function deleteTheme() {
  var pathToTheme = path.join(
    config.root,
    config.themes.path,
    config.themes.name,
  )
  fse.readJson(path.join(pathToTheme, 'theme.json'), (err, json) => {
    if (err) console.error(err)
    if (json != null && json.theme != null && json.theme.root_files != null) {
      Array.prototype.forEach.call(json.theme.root_files, (file) => {
        fse.remove(path.join(pathToTheme, file), (err) => {
          if (err) console.error(err)
        })
      })
    }
  })
}

const MAX_THEME_SIZE = 50 * 1024 * 1024

/**
 * The theme archive URL, accepted only from the configured theme repository
 * over https, so the server cannot be used to fetch internal addresses.
 * Returns {url, name} or null.
 */
export function checkThemeUrl(value) {
  const repository = config.themes.repository || {}
  if (!repository.active || typeof repository.url !== 'string') return null
  let url
  let allowed
  try {
    url = new URL(String(value))
    allowed = new URL(repository.url)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || url.origin !== allowed.origin) return null
  const name = path.basename(url.pathname, '.zip')
  if (!coreUtils.safePath.isSafeName(name)) return null
  return {url: url.href, name}
}

export async function downloadTheme(value) {
  const checked = checkThemeUrl(value)
  if (checked == null) return {res: 'ko', error: 'theme URL not allowed'}
  const {url, name} = checked

  const pathToThemes = path.join(config.root, config.themes.path)
  const PathToTmpTheme = path.resolve(pathToThemes, 'tmp-download')
  try {
    fse.removeSync(PathToTmpTheme)
    mkdirp.sync(PathToTmpTheme)
    const pathToZip = path.join(PathToTmpTheme, name + '.zip')

    const res = await fetch(url, {redirect: 'error'})
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    if (Number(res.headers.get('content-length')) > MAX_THEME_SIZE) {
      throw new Error('theme archive too large')
    }
    const buffer = Buffer.from(await res.arrayBuffer())
    if (buffer.length > MAX_THEME_SIZE)
      throw new Error('theme archive too large')
    fse.writeFileSync(pathToZip, buffer)

    // extract-zip 2 is promise-based and refuses entries outside `dir`
    await extract(pathToZip, {dir: PathToTmpTheme})
    fse.removeSync(pathToZip)

    const dirs = coreUtils.file.getFoldersSync(PathToTmpTheme, false)
    if (dirs.length === 0) throw new Error('empty theme archive')
    fse.removeSync(path.join(pathToThemes, name))
    fse.renameSync(dirs[0].path, path.join(pathToThemes, name))

    let json = config.getLocalConfig()
    json.themes = {name: name}
    config.save(json)
    cmsTemplates.assets.copy()
    return {success: 'ok', theme: await getThemeInfos()}
  } catch (e) {
    console.error(e)
    return {res: 'ko', error: e.message}
  } finally {
    fse.removeSync(PathToTmpTheme)
  }
}

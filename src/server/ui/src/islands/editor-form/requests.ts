import {csrfToken} from '@/lib/api'
import {plainMessage} from '@/lib/messages'
import type {Post} from './types'

// The editor's requests besides saving: uploads, remote sources

export type Upload = {filePath: string; thumbs: {size: string; name: string}[]}

/**
 * Uploads a file for an image or file field (POST /abe/upload). The server
 * names it, and makes the thumbnails of the sizes asked.
 */
export function upload(
  file: File,
  {
    link,
    sizes,
    keepName,
    onProgress,
  }: {
    link: string
    sizes: string[]
    keepName: boolean
    onProgress?: (percent: number) => void
  },
): Promise<Upload> {
  const query = new URLSearchParams({
    baseUrl: link,
    keepName: String(keepName),
  })
  if (sizes.length > 0) query.set('sizes', sizes.join(','))
  const body = new FormData()
  body.append('uploadfile', file)

  // XMLHttpRequest, for the upload progress
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('POST', `/abe/upload/?${query}`)
    request.setRequestHeader('X-CSRF-Token', csrfToken())
    request.setRequestHeader('Accept', 'application/json')
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress?.(Math.round((event.loaded / event.total) * 100))
      }
    }
    request.onerror = () => reject(new Error('The upload failed'))
    request.onload = () => {
      let result: {
        error?: number
        response?: string
        filePath?: string
        thumbs?: {size: string; name: string}[]
      } | null = null
      try {
        result = JSON.parse(request.responseText)
      } catch {
        result = null
      }
      if (
        request.status >= 400 ||
        !result ||
        result.error ||
        !result.filePath
      ) {
        reject(
          new Error(
            result?.response || `The upload failed (${request.status})`,
          ),
        )
        return
      }
      resolve({filePath: result.filePath, thumbs: result.thumbs ?? []})
    }
    request.send(body)
  })
}

/**
 * Entries of a remote source matching the typed text: the source's URL with
 * the text appended, as the classic form did.
 */
export async function searchRemote(
  url: string,
  text: string,
  signal: AbortSignal,
): Promise<unknown[]> {
  const target = new URL(url + encodeURIComponent(text), window.location.href)
  const response = await fetch(target, {
    signal,
    headers: {Accept: 'application/json'},
    credentials:
      target.origin === window.location.origin ? 'same-origin' : 'omit',
  })
  if (!response.ok) throw new Error(`${response.status}`)
  const result: unknown = await response.json()
  return Array.isArray(result) ? result : []
}

/**
 * The values a prefilled source gives again (POST /abe/sql-request).
 */
export async function refreshSource({
  key,
  sourceString,
  prefillQuantity,
  post,
}: {
  key: string
  sourceString: string
  prefillQuantity: string | null
  post: Post
}): Promise<unknown[]> {
  const response = await fetch('/abe/sql-request', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken(),
    },
    credentials: 'same-origin',
    body: JSON.stringify({
      key,
      sourceString,
      prefillQuantity: prefillQuantity ?? 'null',
      json: post,
    }),
  })
  if (!response.ok) throw new Error(`${response.status}`)
  const result: unknown = await response.json()
  return Array.isArray(result) ? result : result == null ? [] : [result]
}

/**
 * Creates a post at a path, or duplicates the post there or moves it
 * (/abe/operations/create|duplicate|update/<path>): a duplicated or moved
 * post is made from the saved version, with the changes given. Resolves to
 * the new post's URL.
 */
export async function movePost(
  operation: 'create' | 'duplicate' | 'update',
  path: string,
  changes: Post,
): Promise<string> {
  const response = await fetch(`/abe/operations/${operation}/${path}`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken(),
    },
    credentials: 'same-origin',
    body: JSON.stringify(changes),
  })
  let result: {
    success?: number
    message?: string
    json?: {abe_meta?: {link?: string}}
  } | null = null
  try {
    result = await response.json()
  } catch {
    result = null
  }
  const link = result?.json?.abe_meta?.link
  if (!response.ok || result?.success != 1 || !link) {
    throw new Error(
      plainMessage(
        result?.message || `${response.status} ${response.statusText}`,
      ),
    )
  }
  return link
}

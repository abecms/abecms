import {plainMessage} from './messages'

// Requests to the back office API. Writes carry the CSRF token the layout
// prints in #globalCsrfToken; the server checks it on every non-GET request.

export function csrfToken(): string {
  const input = document.getElementById('globalCsrfToken')
  return input instanceof HTMLInputElement ? input.value : ''
}

export class ApiError extends Error {}

type Body = Record<string, string>

export async function api<T>(
  url: string,
  {
    method = 'GET',
    body,
    signal,
  }: {method?: string; body?: Body; signal?: AbortSignal} = {},
): Promise<T> {
  const headers: Record<string, string> = {Accept: 'application/json'}
  if (method !== 'GET') headers['X-CSRF-Token'] = csrfToken()
  if (body) headers['Content-Type'] = 'application/x-www-form-urlencoded'
  const response = await fetch(url, {
    method,
    headers,
    body: body ? new URLSearchParams(body).toString() : undefined,
    credentials: 'same-origin',
    signal,
  })
  const text = await response.text()
  let json: unknown
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    throw new ApiError(`${response.status} ${response.statusText}`)
  }
  if (!response.ok) {
    const message = (json as {message?: string} | null)?.message
    throw new ApiError(message || `${response.status} ${response.statusText}`)
  }
  return json as T
}

// The operations answer {success: 1} or {success: 0, message}
export async function operation(url: string, body?: Body) {
  const result = await api<{success?: number | boolean; message?: string}>(
    url,
    {
      method: 'POST',
      body,
    },
  )
  if (!result || !result.success) {
    throw new ApiError(plainMessage(result?.message || 'The operation failed'))
  }
  return result
}

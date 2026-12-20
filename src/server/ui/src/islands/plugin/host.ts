// What a plugin's page module receives: mount(element, abe). The object is
// plain JS, with no React in it, so a plugin may be written with any library
// (or none) and does not depend on the version of React the back office uses.
import {toast} from 'sonner'

import {csrfToken} from '@/lib/api'
import {plainMessage} from '@/lib/messages'

export type PluginUser = {
  name: string
  username: string
  role: {workflow: string; name: string}
} | null

export type PluginContext = {
  plugin: {id: string; base: string}
  user: PluginUser
}

type RequestOptions = {
  method?: string
  // an object is sent as JSON, FormData and URLSearchParams as they are
  body?: unknown
  headers?: Record<string, string>
  signal?: AbortSignal
}

export type Abe = PluginContext & {
  props: unknown
  /** fetch() for the back office: same origin, CSRF token, JSON answers. */
  api: <T = unknown>(url: string, options?: RequestOptions) => Promise<T>
  toast: {
    success: (message: string) => void
    error: (message: string) => void
    info: (message: string) => void
  }
  csrfToken: () => string
}

export class PluginApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function api<T>(
  url: string,
  {method = 'GET', body, headers = {}, signal}: RequestOptions = {},
): Promise<T> {
  const init: RequestInit = {
    method,
    headers: {Accept: 'application/json', ...headers},
    credentials: 'same-origin',
    signal,
  }
  const sent = init.headers as Record<string, string>
  if (method.toUpperCase() !== 'GET') sent['X-CSRF-Token'] = csrfToken()
  if (body instanceof FormData || body instanceof URLSearchParams) {
    init.body = body
  } else if (body !== undefined) {
    sent['Content-Type'] = 'application/json'
    init.body = JSON.stringify(body)
  }

  const response = await fetch(url, init)
  const text = await response.text()
  let data: unknown = text
  if ((response.headers.get('Content-Type') || '').includes('json')) {
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      // keep the text
    }
  }
  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'message' in data
        ? String((data as {message: unknown}).message)
        : `${response.status} ${response.statusText}`
    throw new PluginApiError(plainMessage(message), response.status)
  }
  return data as T
}

export function createAbe(context: PluginContext, props: unknown): Abe {
  return {
    ...context,
    props,
    api,
    toast: {
      success: (message) => toast.success(message),
      error: (message) => toast.error(message),
      info: (message) => toast.info(message),
    },
    csrfToken,
  }
}

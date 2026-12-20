// Draws the pages of the plugins: res.adminPage({module}) prints
// <div data-abe-plugin data-module="/abecms/plugins/<id>/x.js" ...>, and this
// imports the module and calls its mount(element, abe).
import {createRoot} from 'react-dom/client'

import {Toaster} from '@/components/ui/sonner'
import {createAbe, type PluginContext} from './host'

type PluginModule = {
  mount?: (element: HTMLElement, abe: ReturnType<typeof createAbe>) => unknown
  default?: PluginModule['mount']
}

function readJson<T>(value: string | undefined, fallback: T): T {
  try {
    return value ? (JSON.parse(value) as T) : fallback
  } catch {
    return fallback
  }
}

// one toaster for the page, shared with the islands
function ensureToaster() {
  if (window.__abeToaster) return
  window.__abeToaster = true
  const element = document.createElement('div')
  document.body.append(element)
  createRoot(element).render(
    <Toaster position="bottom-right" richColors closeButton />,
  )
}

function showError(element: HTMLElement, message: string) {
  const box = document.createElement('div')
  box.className =
    'border-destructive/50 text-destructive rounded-md border p-4 text-sm'
  box.setAttribute('role', 'alert')
  box.textContent = message
  element.replaceChildren(box)
}

async function start(element: HTMLElement) {
  const url = element.dataset.module || ''
  // only the plugins' public folders, on this server
  if (!url.startsWith('/abecms/plugins/')) {
    showError(element, 'This plugin page has no valid module.')
    return
  }
  const context = readJson<PluginContext>(element.dataset.context, {
    plugin: {id: '', base: ''},
    user: null,
  })
  const props = readJson<unknown>(element.dataset.props, {})
  try {
    const module = (await import(/* @vite-ignore */ url)) as PluginModule
    const mount = module.mount ?? module.default
    if (typeof mount !== 'function')
      throw new Error(`${url} exports no mount function`)
    await mount(element, createAbe(context, props))
  } catch (error) {
    console.error(error)
    showError(
      element,
      `The plugin ${context.plugin.id} could not draw this page.`,
    )
  }
}

function startAll() {
  ensureToaster()
  document
    .querySelectorAll<HTMLElement>('[data-abe-plugin]')
    .forEach((element) => void start(element))
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startAll, {once: true})
} else {
  startAll()
}

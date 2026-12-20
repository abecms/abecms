// A field of a type a plugin adds: the plugin's module draws it in a box
// and reports its value. The module exports
//   mount(element, context) => {update?(value), destroy?()} | (() => void)
// (docs/plugins.md). The value is text, saved and previewed as a text field.
import {useEffect, useRef, useState} from 'react'

import {createAbe} from '@/islands/plugin/host'
import type {Field} from './types'

export type PluginFieldContext = {
  value: string
  // the id the field's label points at, for the plugin's input
  id: string
  describedBy?: string
  field: {
    key: string
    label: string
    required: boolean
    readOnly: boolean
    placeholder: string
    params: Record<string, string>
  }
  onChange: (value: string) => void
  onFocus: () => void
  onBlur: () => void
  abe: ReturnType<typeof createAbe>
}

type Handle = {update?: (value: string) => void; destroy?: () => void}

type FieldModule = {
  mount?: (element: HTMLElement, context: PluginFieldContext) => unknown
  default?: FieldModule['mount']
}

function handleOf(result: unknown): Handle {
  if (typeof result === 'function') return {destroy: result as () => void}
  if (result != null && typeof result === 'object') return result as Handle
  return {}
}

type Props = {
  field: Field
  value: string
  invalid: boolean
  id: string
  describedBy?: string
  onChange: (value: string) => void
  onFocus: () => void
  onBlur: () => void
}

export function PluginField(props: Props) {
  const {field, value, invalid} = props
  const box = useRef<HTMLDivElement>(null)
  const handle = useRef<Handle>({})
  // the value the plugin last reported: no need to give it back
  const reported = useRef(value)
  // the callbacks change on each render: the plugin keeps the first ones
  const latest = useRef(props)
  latest.current = props
  const [failed, setFailed] = useState(false)
  const plugin = field.plugin

  useEffect(() => {
    const element = box.current
    if (element == null || plugin == null) return
    let cancelled = false
    import(/* @vite-ignore */ plugin.module)
      .then((module: FieldModule) => {
        if (cancelled) return
        const mount = module.mount ?? module.default
        if (typeof mount !== 'function')
          throw new Error(`${plugin.module} exports no mount function`)
        const current = latest.current
        const result = mount(element, {
          value: current.value,
          id: current.id,
          describedBy: current.describedBy,
          field: {
            key: field.key,
            label: field.label,
            required: field.required,
            readOnly: field.readOnly,
            placeholder: field.placeholder,
            params: plugin.params,
          },
          onChange: (next) => {
            const text = typeof next === 'string' ? next : String(next ?? '')
            reported.current = text
            latest.current.onChange(text)
          },
          onFocus: () => latest.current.onFocus(),
          onBlur: () => latest.current.onBlur(),
          abe: createAbe(
            {
              plugin: {id: plugin.id, base: `/abecms/plugins/${plugin.id}/`},
              user: null,
            },
            {},
          ),
        })
        handle.current = handleOf(result)
      })
      .catch((error: unknown) => {
        console.error(error)
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
      handle.current.destroy?.()
      handle.current = {}
      element.replaceChildren()
    }
    // the module is mounted once per field: the other values it reads are
    // the first ones, or go through latest
  }, [plugin?.module, field.key])

  // a value changed by the form (a list item moved, a reset): tell the plugin
  useEffect(() => {
    if (value === reported.current) return
    reported.current = value
    handle.current.update?.(value)
  }, [value])

  if (plugin == null || failed) {
    return (
      <p className="text-destructive text-sm" role="alert">
        The {plugin?.type ?? 'plugin'} field could not be shown: its plugin
        failed to load.
      </p>
    )
  }
  return (
    <div
      ref={box}
      data-plugin-field={plugin.type}
      aria-invalid={invalid || undefined}
      className="aria-invalid:ring-destructive/40 min-h-9 rounded-md aria-invalid:ring-2"
    />
  )
}

import {useEffect, useMemo, useRef, useState} from 'react'
import {Info, Pencil, Save, Send, Undo2} from 'lucide-react'
import {toast} from 'sonner'

import {Button} from '@/components/ui/button'
import {Tabs, TabsContent, TabsList, TabsTrigger} from '@/components/ui/tabs'
import {csrfToken} from '@/lib/api'
import {plainMessage} from '@/lib/messages'
import {FormField} from './fields'
import {highlight, reloadPreview, writePreview} from './preview'
import type {EditorFormProps, Field, Post, Section, Workflow} from './types'
import {
  applyValues,
  checksRequired,
  fieldsOf,
  initialValues,
  missingRequired,
  tabLabel,
  workflowLabel,
  type Values,
} from './values'

// The post as the server rendered it, printed by the layout in
// <html data-json> (escaped by the printJson helper)
function readPost(): Post {
  const raw = document.documentElement.getAttribute('data-json')
  if (!raw) return {}
  try {
    return JSON.parse(
      unescape(raw.replace(/&quot;/g, '"')).replace(/%27/g, "'"),
    ) as Post
  } catch {
    return {}
  }
}

function classicUrl() {
  const url = new URL(window.location.href)
  url.searchParams.set('ui', 'classic')
  return url.pathname + url.search
}

const WORKFLOW_ICONS: Record<string, typeof Save> = {
  publish: Send,
  edit: Pencil,
  reject: Undo2,
}

type Result = {success?: number; error?: string; message?: string}

async function submit(flow: Workflow, link: string, post: Post) {
  const response = await fetch(flow.url + link, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken(),
    },
    body: JSON.stringify({json: post}),
    credentials: 'same-origin',
  })
  let result: Result | null = null
  try {
    result = (await response.json()) as Result
  } catch {
    result = null
  }
  if (!response.ok || !result || result.error || result.success != 1) {
    throw new Error(
      plainMessage(
        result?.error ||
          result?.message ||
          `${response.status} ${response.statusText}`,
      ),
    )
  }
}

// The post editor's form: the fields of the post's template, by tab, with
// the preview updated as the user types, and the workflow buttons
export function EditorForm({schema, link, workflows}: EditorFormProps) {
  const post = useMemo(readPost, [])
  const fields = useMemo(() => fieldsOf(schema), [schema])
  const [values, setValues] = useState<Values>(() => initialValues(fields))
  const [invalid, setInvalid] = useState<Set<string>>(new Set())
  const [tab, setTab] = useState(schema.tabs[0]?.name ?? '')
  const [saving, setSaving] = useState<string | null>(null)
  const changed = useRef(new Set<string>())
  const stale = useRef(false)

  const valuesRef = useRef(values)
  valuesRef.current = values
  const current = () =>
    applyValues(post, fields, valuesRef.current, changed.current)

  // leaving the page with changes not saved asks first
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (changed.current.size > 0 && saving == null) event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [saving])

  const change = (field: Field, value: string) => {
    changed.current.add(field.key)
    setValues((previous) => ({...previous, [field.key]: value}))
    if (invalid.has(field.key) && value.trim()) {
      setInvalid((previous) => {
        const next = new Set(previous)
        next.delete(field.key)
        return next
      })
    }
    if (field.reload) stale.current = true
    else if (field.visible)
      writePreview(field.key, value, field.type === 'rich')
  }

  const blur = (field: Field) => {
    if (field.visible) highlight(field.key, false)
    if (field.reload && stale.current) {
      stale.current = false
      reloadPreview(current()).catch(() =>
        toast.error('The preview could not be refreshed'),
      )
    }
  }

  const save = async (flow: Workflow) => {
    if (checksRequired(flow.status)) {
      const missing = missingRequired(fields, values)
      if (missing.length > 0) {
        setInvalid(new Set(missing.map((field) => field.key)))
        const first = missing[0]
        const owner = schema.tabs.find((candidate) =>
          fieldsOf({tabs: [candidate], readOnly: false}).includes(first),
        )
        if (owner) setTab(owner.name)
        toast.error(
          missing.length === 1
            ? `${first.label} is required`
            : `${missing.length} required fields are empty`,
        )
        return
      }
    }
    setSaving(flow.status)
    try {
      await submit(flow, link, current())
      changed.current.clear()
      // the page shows the new status, its workflow and its revisions
      window.location.reload()
    } catch (error) {
      setSaving(null)
      toast.error((error as Error).message || 'The post could not be saved')
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-background text-foreground">
      <Tabs
        value={tab}
        onValueChange={setTab}
        className="flex min-h-0 flex-1 flex-col gap-0"
      >
        {schema.tabs.length > 1 && (
          <div className="border-b px-3 pt-3 pb-2">
            <TabsList className="w-full justify-start overflow-x-auto">
              {schema.tabs.map(({name}) => (
                <TabsTrigger key={name} value={name} className="flex-none">
                  {tabLabel(name)}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {schema.tabs.map(({name, sections}) => (
            <TabsContent
              key={name}
              value={name}
              className="flex flex-col gap-4 p-3 data-[state=inactive]:hidden"
            >
              {sections.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  This tab has no field to edit.
                </p>
              )}
              {sections.map((section, index) => (
                <SectionCard key={index} section={section}>
                  {section.kind === 'fields' &&
                    section.fields.map((field) => (
                      <FormField
                        key={field.key}
                        field={field}
                        value={values[field.key] ?? ''}
                        invalid={invalid.has(field.key)}
                        onChange={(value) => change(field, value)}
                        onFocus={() =>
                          field.visible && highlight(field.key, true)
                        }
                        onBlur={() => blur(field)}
                      />
                    ))}
                </SectionCard>
              ))}
            </TabsContent>
          ))}
        </div>
      </Tabs>
      {workflows.length > 0 && (
        <footer className="flex flex-wrap items-center justify-end gap-2 border-t bg-muted/40 px-3 py-2">
          {workflows.map((flow) => {
            const Icon = WORKFLOW_ICONS[flow.status] ?? Save
            const primary = flow.status !== 'reject' && flow.status !== 'save'
            return (
              <Button
                key={flow.url}
                size="sm"
                variant={
                  flow.status === 'reject'
                    ? 'outline'
                    : primary
                      ? 'default'
                      : 'secondary'
                }
                disabled={saving != null || schema.readOnly}
                onClick={() => save(flow)}
              >
                <Icon />
                {saving === flow.status
                  ? 'Saving…'
                  : workflowLabel(flow.status)}
              </Button>
            )
          })}
        </footer>
      )}
    </div>
  )
}

function SectionCard({
  section,
  children,
}: {
  section: Section
  children: React.ReactNode
}) {
  if (section.kind === 'unsupported') {
    return (
      <Notice title={section.title}>
        {section.reason === 'slug'
          ? 'The post’s path and template are changed in the classic form.'
          : 'This list is edited in the classic form for now. Its items are kept as they are when you save here.'}
      </Notice>
    )
  }
  const content = (
    <>
      <div className="flex flex-col gap-4">{children}</div>
      {section.unsupported?.map((item) => (
        <Notice key={item.key} title={item.label}>
          This field picks from a list: it is edited in the classic form for
          now, and kept as it is when you save here.
        </Notice>
      ))}
    </>
  )
  if (!section.title)
    return <div className="flex flex-col gap-4">{content}</div>
  return (
    <section className="flex flex-col gap-4 rounded-lg border bg-card p-3 shadow-xs">
      <h3 className="text-sm font-semibold">{section.title}</h3>
      {content}
    </section>
  )
}

function Notice({title, children}: {title: string; children: React.ReactNode}) {
  return (
    <div className="flex gap-2 rounded-lg border border-dashed bg-muted/40 p-3 text-sm">
      <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="flex flex-col gap-1">
        <span className="font-medium">{title}</span>
        <span className="text-muted-foreground">{children}</span>
        <a href={classicUrl()} className="w-fit text-primary underline">
          Open the classic form
        </a>
      </div>
    </div>
  )
}

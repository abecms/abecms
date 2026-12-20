import {useCallback, useEffect, useMemo, useRef, useState} from 'react'
import {Info, Pencil, Save, Send, Undo2} from 'lucide-react'
import {toast} from 'sonner'

import {Button} from '@/components/ui/button'
import {Tabs, TabsContent, TabsList, TabsTrigger} from '@/components/ui/tabs'
import {csrfToken} from '@/lib/api'
import {plainMessage} from '@/lib/messages'
import {FormField} from './fields'
import {ListSection} from './list-section'
import {PathSection} from './path-section'
import {highlight, reloadPreview, writePreview} from './preview'
import type {
  EditorFormProps,
  Field,
  ListSection as List,
  Post,
  Section,
  Workflow,
} from './types'
import {
  applyValues,
  checksRequired,
  emptyValue,
  fieldsOf,
  initialRows,
  initialValues,
  isEmpty,
  itemId,
  listsOf,
  missingRequired,
  moveRow,
  newRow,
  tabLabel,
  workflowLabel,
  type FieldValue,
  type Lists,
  type Missing,
  type Row,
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
  const lists = useMemo(() => listsOf(schema), [schema])
  const [values, setValues] = useState<Values>(() => initialValues(fields))
  const [rows, setRows] = useState<Lists>(() =>
    Object.fromEntries(lists.map((list) => [list.name, initialRows(list)])),
  )
  const [invalid, setInvalid] = useState<Set<string>>(new Set())
  const [tab, setTab] = useState(schema.tabs[0]?.name ?? '')
  const [saving, setSaving] = useState<string | null>(null)
  const changed = useRef(new Set<string>())
  // the preview misses a change: render it again when the field is left
  const stale = useRef(false)

  // the latest values, for the requests made between two renders
  const valuesRef = useRef(values)
  const rowsRef = useRef(rows)
  const current = useCallback(
    () =>
      applyValues(
        post,
        fields,
        valuesRef.current,
        changed.current,
        lists,
        rowsRef.current,
      ),
    [post, fields, lists],
  )

  const refresh = useCallback(() => {
    stale.current = false
    reloadPreview(current()).catch(() =>
      toast.error('The preview could not be refreshed'),
    )
  }, [current])

  // leaving the page with changes not saved asks first
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (changed.current.size > 0 && saving == null) event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [saving])

  const clearInvalid = (id: string, value: FieldValue) => {
    if (!invalid.has(id) || isEmpty(value)) return
    setInvalid((previous) => {
      const next = new Set(previous)
      next.delete(id)
      return next
    })
  }

  // shows a change in the preview: in place when the preview has the
  // field's markers, else by rendering it again
  const preview = (field: Field, markerKey: string, value: FieldValue) => {
    if (field.type === 'source') {
      refresh()
      return
    }
    if (field.reload) {
      stale.current = true
      return
    }
    if (!field.visible) return
    const written = writePreview(
      markerKey,
      typeof value === 'string' ? value : '',
      field.type === 'rich',
    )
    if (!written) stale.current = true
  }

  const change = (field: Field, value: FieldValue) => {
    changed.current.add(field.key)
    valuesRef.current = {...valuesRef.current, [field.key]: value}
    setValues(valuesRef.current)
    clearInvalid(field.key, value)
    preview(field, field.key, value)
  }

  const setListRows = (list: List, next: Row[]) => {
    changed.current.add(list.name)
    rowsRef.current = {...rowsRef.current, [list.name]: next}
    setRows(rowsRef.current)
  }

  const changeItem = (
    list: List,
    index: number,
    field: Field,
    value: FieldValue,
  ) => {
    const current = rowsRef.current[list.name] ?? []
    const row = current[index]
    if (!row) return
    setListRows(
      list,
      current.map((other, position) =>
        position === index
          ? {...other, values: {...other.values, [field.key]: value}}
          : other,
      ),
    )
    clearInvalid(itemId(list.name, row.id, field.key), value)
    preview(field, `${list.name}[${index}].${field.key}`, value)
  }

  const addItem = (list: List) => {
    const row = newRow(list)
    setListRows(list, [...(rowsRef.current[list.name] ?? []), row])
    return row.id
  }

  const removeItem = (list: List, index: number) => {
    const before = rowsRef.current[list.name] ?? []
    setListRows(
      list,
      before.filter((_, position) => position !== index),
    )
    refresh()
    toast(`Item ${index + 1} removed from ${list.title}`, {
      action: {
        label: 'Undo',
        onClick: () => {
          setListRows(list, before)
          refresh()
        },
      },
    })
  }

  const moveItem = (list: List, from: number, to: number) => {
    setListRows(list, moveRow(rowsRef.current[list.name] ?? [], from, to))
    refresh()
  }

  const leave = (field: Field, markerKey: string) => {
    if (field.visible) highlight(markerKey, false)
    if (stale.current) refresh()
  }

  const enter = (field: Field, markerKey: string) => {
    if (field.visible) highlight(markerKey, true)
  }

  const tabOf = (missing: Missing) =>
    schema.tabs.find((candidate) =>
      candidate.sections.some(
        (section) =>
          (section.kind === 'fields' || section.kind === 'list') &&
          section.fields.includes(missing.field),
      ),
    )

  const save = async (flow: Workflow) => {
    if (checksRequired(flow.status)) {
      const missing = missingRequired(fields, values, lists, rows)
      if (missing.length > 0) {
        setInvalid(new Set(missing.map((entry) => entry.id)))
        const owner = tabOf(missing[0])
        if (owner) setTab(owner.name)
        toast.error(
          missing.length === 1
            ? `${missing[0].label} is required`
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

  const fieldProps = {link, post: current}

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
              {sections.map((section, index) =>
                section.kind === 'list' ? (
                  <ListSection
                    key={section.name}
                    list={section}
                    rows={rows[section.name] ?? []}
                    invalid={invalid}
                    readOnly={schema.readOnly}
                    onAdd={() => addItem(section)}
                    onRemove={(position) => removeItem(section, position)}
                    onMove={(from, to) => moveItem(section, from, to)}
                    renderField={(field, row, position) => {
                      const marker = `${section.name}[${position}].${field.key}`
                      return (
                        <FormField
                          key={field.key}
                          {...fieldProps}
                          field={field}
                          value={row.values[field.key] ?? emptyValue(field)}
                          invalid={invalid.has(
                            itemId(section.name, row.id, field.key),
                          )}
                          onChange={(value) =>
                            changeItem(section, position, field, value)
                          }
                          onFocus={() => enter(field, marker)}
                          onBlur={() => leave(field, marker)}
                        />
                      )
                    }}
                  />
                ) : section.kind === 'path' ? (
                  <PathSection
                    key="path"
                    section={section}
                    post={current}
                    dirty={() => changed.current.size > 0}
                  />
                ) : (
                  <SectionCard key={index} section={section}>
                    {section.kind === 'fields' &&
                      section.fields.map((field) => (
                        <FormField
                          key={field.key}
                          {...fieldProps}
                          field={field}
                          value={values[field.key] ?? emptyValue(field)}
                          invalid={invalid.has(field.key)}
                          onChange={(value) => change(field, value)}
                          onFocus={() => enter(field, field.key)}
                          onBlur={() => leave(field, field.key)}
                        />
                      ))}
                  </SectionCard>
                ),
              )}
            </TabsContent>
          ))}
          <Slot name="form" className="px-3 pb-3" />
        </div>
      </Tabs>
      {(workflows.length > 0 || hasSlot('toolbar')) && (
        <footer className="flex flex-wrap items-center justify-end gap-2 border-t bg-muted/40 px-3 py-2">
          <Slot name="toolbar" className="contents" />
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

// What plugins add to the classic form with the engine-more and
// toolbar-more partials: the editor view prints them in
// <template data-abe-slot>, and the form shows them in its slots. Their
// scripts run once, when the slot is mounted.
function slotTemplate(name: string): HTMLTemplateElement | null {
  const template = document.querySelector(`template[data-abe-slot="${name}"]`)
  return template instanceof HTMLTemplateElement &&
    template.innerHTML.trim() !== ''
    ? template
    : null
}

function hasSlot(name: string) {
  return slotTemplate(name) != null
}

function Slot({name, className}: {name: string; className?: string}) {
  const template = useMemo(() => slotTemplate(name), [name])
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const element = ref.current
    if (!template || !element || element.childNodes.length > 0) return
    element.append(document.importNode(template.content, true))
  }, [template])
  if (!template) return null
  return <div ref={ref} className={className} data-abe-slot={name} />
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
        The post’s path and template are changed in the classic form.
      </Notice>
    )
  }
  const content = <div className="flex flex-col gap-4">{children}</div>
  if (section.kind !== 'fields' || !section.title) return content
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

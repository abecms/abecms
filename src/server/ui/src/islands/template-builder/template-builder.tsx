import {useRef, useState, type DragEvent} from 'react'
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  LayoutTemplate,
  Plus,
  TriangleAlert,
  X,
} from 'lucide-react'
import {toast} from 'sonner'

import {Button} from '@/components/ui/button'
import {Input} from '@/components/ui/input'
import {Label} from '@/components/ui/label'
import {ApiError, operation} from '@/lib/api'
import {cn} from '@/lib/utils'
import {
  blockFolder,
  blockLabel,
  insert,
  move,
  templateNameError,
  type Entry,
} from './compose'
import type {BuilderProps} from './types'

// what a drag carries: a block from the list, or an entry being moved
const NEW_BLOCK = 'application/x-abe-block'
const MOVED_ENTRY = 'application/x-abe-entry'

const LAYOUT_MESSAGES = {
  missing:
    'The theme has no layout template (layout.html in the templates folder): templates cannot be built from blocks.',
  'no-region':
    'The layout template has no region tag ({{abe type="region"}}) to put the blocks in.',
}

export function TemplateBuilder({
  blocks = [],
  templates: initialTemplates = [],
  layout,
}: BuilderProps) {
  const [entries, setEntries] = useState<Entry[]>([])
  const [templates, setTemplates] = useState(initialTemplates)
  const [name, setName] = useState('')
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  // where a dragged block would land: before the entry at this index
  const [dropAt, setDropAt] = useState<number | null>(null)
  const nextKey = useRef(1)

  const nameError = templateNameError(name.trim(), templates)
  const canSave =
    layout === 'ok' && entries.length > 0 && nameError == null && !busy

  function add(block: string, at = entries.length) {
    setEntries((list) => insert(list, at, {key: nextKey.current++, block}))
  }

  function onDragOver(event: DragEvent, index: number) {
    const types = event.dataTransfer.types
    if (!types.includes(NEW_BLOCK) && !types.includes(MOVED_ENTRY)) return
    event.preventDefault()
    // over the lower half of an entry, the block goes after it
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
    const after = event.clientY > box.top + box.height / 2
    setDropAt(
      index >= entries.length ? entries.length : index + (after ? 1 : 0),
    )
  }

  function onDrop(event: DragEvent) {
    event.preventDefault()
    const at = dropAt ?? entries.length
    setDropAt(null)
    const block = event.dataTransfer.getData(NEW_BLOCK)
    if (block) return add(block, at)
    const from = Number(event.dataTransfer.getData(MOVED_ENTRY))
    if (Number.isInteger(from)) setEntries((list) => move(list, from, at))
  }

  async function save() {
    setTouched(true)
    if (!canSave) return
    setBusy(true)
    const template = name.trim()
    try {
      await operation('/abe/build-template/', {
        name: template,
        partials: entries.map((entry) => entry.block).join(','),
      })
      toast.success(`Template ${template} created`, {
        description: 'Choose it in the manager to create a post with it.',
      })
      setTemplates((list) => [...list, template].sort())
      setEntries([])
      setName('')
      setTouched(false)
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl p-6 text-sm">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">
          Design a template
        </h1>
        <p className="text-muted-foreground mt-1 max-w-2xl">
          Stack the blocks of your theme to make a new template. Blocks are the
          partials that come with a .png preview.
        </p>
      </div>

      {layout !== 'ok' && (
        <div
          role="alert"
          className="border-destructive/30 bg-destructive/5 text-destructive mb-6 flex items-start gap-2 rounded-lg border p-3"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <p>{LAYOUT_MESSAGES[layout]}</p>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-[18rem_1fr]">
        <section aria-labelledby="blocks-title">
          <h2
            id="blocks-title"
            className="text-muted-foreground mb-2 text-xs font-medium tracking-wide uppercase"
          >
            Blocks ({blocks.length})
          </h2>
          {blocks.length === 0 ? (
            <p className="text-muted-foreground bg-card rounded-lg border p-4">
              No block yet: add a .png preview next to a partial, with the same
              name (header.html and header.png).
            </p>
          ) : (
            <ul className="grid max-h-[70vh] gap-2 overflow-y-auto pr-1">
              {blocks.map((block) => (
                <li key={block}>
                  <button
                    type="button"
                    draggable
                    onDragStart={(event) => {
                      event.dataTransfer.setData(NEW_BLOCK, block)
                      event.dataTransfer.effectAllowed = 'copy'
                    }}
                    onDragEnd={() => setDropAt(null)}
                    onClick={() => add(block)}
                    className="group bg-card hover:border-primary/50 focus-visible:ring-ring/50 relative block w-full cursor-grab overflow-hidden rounded-lg border text-left shadow-xs transition outline-none focus-visible:ring-[3px] active:cursor-grabbing"
                    aria-label={`Add the block ${blockLabel(block)}`}
                  >
                    <img
                      src={'/' + block}
                      alt=""
                      className="bg-muted aspect-[16/7] w-full object-cover object-top"
                      draggable={false}
                    />
                    <span className="text-foreground flex items-center justify-between gap-2 px-3 py-2">
                      <span className="min-w-0 truncate" title={block}>
                        <span className="capitalize">{blockLabel(block)}</span>
                        {blockFolder(block) && (
                          <span className="text-muted-foreground ml-1.5 text-xs">
                            {blockFolder(block)}
                          </span>
                        )}
                      </span>
                      <Plus className="text-muted-foreground group-hover:text-primary size-4 shrink-0" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="template-title" className="min-w-0">
          <div className="bg-card mb-4 flex flex-wrap items-end gap-3 rounded-lg border p-3 shadow-xs">
            <div className="grid min-w-56 flex-1 gap-1.5">
              <Label htmlFor="template-name">Template name</Label>
              <Input
                id="template-name"
                value={name}
                placeholder="article/long-read"
                aria-invalid={touched && nameError ? true : undefined}
                onChange={(event) => setName(event.target.value)}
                onBlur={() => name && setTouched(true)}
                onKeyDown={(event) => event.key === 'Enter' && save()}
              />
            </div>
            <Button onClick={save} disabled={busy || layout !== 'ok'}>
              <LayoutTemplate />
              Create template
            </Button>
            {touched && nameError && (
              <p className="text-destructive w-full text-xs">{nameError}</p>
            )}
            {touched && !nameError && entries.length === 0 && (
              <p className="text-destructive w-full text-xs">
                Add at least one block
              </p>
            )}
          </div>

          <h2
            id="template-title"
            className="text-muted-foreground mb-2 text-xs font-medium tracking-wide uppercase"
          >
            Template ({entries.length}{' '}
            {entries.length === 1 ? 'block' : 'blocks'})
          </h2>
          <ol
            aria-label="Blocks of the template, in order"
            onDragOver={(event) => onDragOver(event, entries.length)}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node))
                setDropAt(null)
            }}
            onDrop={onDrop}
            className={cn(
              'bg-card min-h-40 rounded-lg border p-2 shadow-xs transition',
              dropAt != null && 'border-primary ring-primary/20 ring-[3px]',
            )}
          >
            {entries.map((entry, index) => (
              <li
                key={entry.key}
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.setData(MOVED_ENTRY, String(index))
                  event.dataTransfer.effectAllowed = 'move'
                }}
                onDragEnd={() => setDropAt(null)}
                onDragOver={(event) => {
                  event.stopPropagation()
                  onDragOver(event, index)
                }}
                className={cn(
                  'group relative flex items-center gap-3 rounded-md p-1.5 hover:bg-muted/60',
                  dropAt === index &&
                    'before:bg-primary before:absolute before:inset-x-1 before:-top-px before:h-0.5 before:rounded',
                  dropAt === entries.length &&
                    index === entries.length - 1 &&
                    'after:bg-primary after:absolute after:inset-x-1 after:-bottom-px after:h-0.5 after:rounded',
                )}
              >
                <GripVertical className="text-muted-foreground size-4 shrink-0 cursor-grab" />
                <img
                  src={'/' + entry.block}
                  alt=""
                  draggable={false}
                  className="bg-muted h-12 w-24 shrink-0 rounded border object-cover object-top"
                />
                <div className="flex min-w-0 flex-1 items-baseline gap-2">
                  <span className="text-muted-foreground tabular-nums">
                    {index + 1}.
                  </span>
                  <span className="truncate capitalize" title={entry.block}>
                    {blockLabel(entry.block)}
                  </span>
                </div>
                <div className="flex shrink-0 gap-0.5">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    aria-label={`Move ${blockLabel(entry.block)} up`}
                    disabled={index === 0}
                    onClick={() =>
                      setEntries((list) => move(list, index, index - 1))
                    }
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    aria-label={`Move ${blockLabel(entry.block)} down`}
                    disabled={index === entries.length - 1}
                    onClick={() =>
                      setEntries((list) => move(list, index, index + 2))
                    }
                  >
                    <ArrowDown />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="hover:text-destructive size-7"
                    aria-label={`Remove ${blockLabel(entry.block)}`}
                    onClick={() =>
                      setEntries((list) =>
                        list.filter((item) => item.key !== entry.key),
                      )
                    }
                  >
                    <X />
                  </Button>
                </div>
              </li>
            ))}
            {entries.length === 0 && (
              <li className="text-muted-foreground flex h-36 flex-col items-center justify-center gap-1 text-center">
                <span>Drag blocks here, or click them.</span>
                <span className="text-xs">
                  They go into the layout&apos;s region, top to bottom.
                </span>
              </li>
            )}
          </ol>
        </section>
      </div>
    </div>
  )
}

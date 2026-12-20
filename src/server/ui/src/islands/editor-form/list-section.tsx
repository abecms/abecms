import {useState, type ReactNode} from 'react'
import {ArrowDown, ArrowUp, ChevronRight, Plus, Trash2} from 'lucide-react'

import {Button} from '@/components/ui/button'
import {cn} from '@/lib/utils'
import type {Field, ListSection as List} from './types'
import {itemId, labelOf, type Row} from './values'

type Props = {
  list: List
  rows: Row[]
  invalid: Set<string>
  readOnly: boolean
  renderField: (field: Field, row: Row, index: number) => ReactNode
  onAdd: () => string
  onRemove: (index: number) => void
  onMove: (from: number, to: number) => void
}

// A short label for an item: its first value that reads as text
function summary(list: List, row: Row): string {
  for (const field of list.fields) {
    const value = row.values[field.key]
    if (typeof value === 'string' && value.trim()) return value.trim()
    if (Array.isArray(value) && value.length > 0 && field.source) {
      return value
        .map((entry) => labelOf(entry, field.source!.display))
        .join(', ')
    }
  }
  return ''
}

// The items of an {{#each}} list: each one folds open to show its fields,
// and can be moved or removed; new items are added at the end
export function ListSection({
  list,
  rows,
  invalid,
  readOnly,
  renderField,
  onAdd,
  onRemove,
  onMove,
}: Props) {
  const [open, setOpen] = useState<Set<string>>(new Set())
  const toggle = (id: string) =>
    setOpen((previous) => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <section
      className="flex flex-col gap-3 rounded-lg border bg-card p-3 shadow-xs"
      aria-label={list.title}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">
          {list.title}
          <span className="ml-1.5 font-normal text-muted-foreground tabular-nums">
            {rows.length}
          </span>
        </h3>
        {!readOnly && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              const id = onAdd()
              setOpen((previous) => new Set(previous).add(id))
            }}
          >
            <Plus /> Add an item
          </Button>
        )}
      </div>

      {rows.length === 0 && (
        <p className="text-sm text-muted-foreground">No item yet.</p>
      )}

      <ol className="flex flex-col gap-2">
        {rows.map((row, index) => {
          const hasError = list.fields.some((field) =>
            invalid.has(itemId(list.name, row.id, field.key)),
          )
          const expanded = open.has(row.id) || hasError
          const text = summary(list, row)
          const panelId = `${list.name}-${row.id}`
          return (
            <li
              key={row.id}
              className={cn(
                'rounded-md border bg-background',
                hasError && 'border-destructive',
              )}
            >
              <div className="flex items-center gap-1 p-1">
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-1.5 rounded-sm px-1.5 py-1 text-left text-sm hover:bg-muted"
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  onClick={() => toggle(row.id)}
                >
                  <ChevronRight
                    className={cn(
                      'size-4 shrink-0 text-muted-foreground transition-transform',
                      expanded && 'rotate-90',
                    )}
                  />
                  <span className="shrink-0 font-medium tabular-nums">
                    {index + 1}.
                  </span>
                  <span
                    className={cn(
                      'truncate',
                      !text && 'text-muted-foreground italic',
                    )}
                  >
                    {text || 'Empty item'}
                  </span>
                </button>
                {!readOnly && (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      aria-label={`Move item ${index + 1} up`}
                      disabled={index === 0}
                      onClick={() => onMove(index, index - 1)}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      aria-label={`Move item ${index + 1} down`}
                      disabled={index === rows.length - 1}
                      onClick={() => onMove(index, index + 1)}
                    >
                      <ArrowDown />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7 text-destructive hover:text-destructive"
                      aria-label={`Remove item ${index + 1}`}
                      onClick={() => onRemove(index)}
                    >
                      <Trash2 />
                    </Button>
                  </>
                )}
              </div>
              {expanded && (
                <div
                  id={panelId}
                  className="flex flex-col gap-4 border-t px-3 pt-3 pb-3"
                >
                  {list.fields.map((field) => renderField(field, row, index))}
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

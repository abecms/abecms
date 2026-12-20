import {useEffect, useMemo, useRef, useState} from 'react'
import {LoaderCircle, RefreshCw, X} from 'lucide-react'
import {toast} from 'sonner'

import {Button} from '@/components/ui/button'
import {Input} from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {useDebounced} from '@/lib/use-debounced'
import {cn} from '@/lib/utils'
import type {FieldProps} from './fields'
import {refreshSource, searchRemote} from './requests'
import type {Choice, Source} from './types'
import {fillUrl, labelOf, sameEntry} from './values'

type SourceFieldProps = Omit<FieldProps, 'value'> & {
  value: unknown[]
  id: string
  describedBy?: string
}

const NONE = '__none__'

// A field that picks entries from a source: a select for one entry, a list
// of picked entries with a select or a search to add more
export function SourceField(props: SourceFieldProps) {
  const {field} = props
  const source = field.source
  if (!source) return null
  if (source.mode === 'select')
    return <SingleSelect {...props} source={source} />
  return <Picker {...props} source={source} />
}

function labelFor(entry: unknown, source: Source): string {
  const known = source.choices.find((choice) => sameEntry(choice.value, entry))
  return known?.label ?? labelOf(entry, source.display)
}

function SingleSelect({
  field,
  value,
  source,
  invalid,
  onChange,
  onFocus,
  onBlur,
  id,
  describedBy,
}: SourceFieldProps & {source: Source}) {
  const current = value[0]
  let choices = source.choices
  let index = choices.findIndex((choice) => sameEntry(choice.value, current))
  // a value the source no longer has stays shown
  if (index < 0 && current != null && current !== '') {
    choices = [{value: current, label: labelFor(current, source)}, ...choices]
    index = 0
  }

  return (
    <Select
      value={index < 0 ? NONE : String(index)}
      disabled={field.readOnly}
      onValueChange={(next) =>
        onChange(next === NONE ? [] : [choices[Number(next)].value])
      }
    >
      <SelectTrigger
        id={id}
        className="w-full"
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onFocus={onFocus}
        onBlur={onBlur}
      >
        <SelectValue placeholder={field.placeholder || 'Choose…'} />
      </SelectTrigger>
      <SelectContent position="popper" className="z-[1100]">
        {!field.required && (
          <SelectItem value={NONE}>
            <span className="text-muted-foreground">None</span>
          </SelectItem>
        )}
        {choices.map((choice, position) => (
          <SelectItem key={position} value={String(position)}>
            {choice.label || '—'}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function Picker({
  field,
  value,
  source,
  invalid,
  onChange,
  onFocus,
  onBlur,
  post,
  id,
  describedBy,
}: SourceFieldProps & {source: Source}) {
  const [refreshing, setRefreshing] = useState(false)
  const full = field.maxLength != null && value.length >= field.maxLength
  // one entry at most: a new pick replaces it
  const single = field.maxLength === 1

  const add = (entry: unknown) => {
    if (value.some((picked) => sameEntry(picked, entry))) return
    if (single) onChange([entry])
    else if (!full) onChange([...value, entry])
  }

  const refresh = async () => {
    if (!source.refresh) return
    setRefreshing(true)
    try {
      onChange(
        await refreshSource({
          key: field.key,
          sourceString: source.refresh.sourceString,
          prefillQuantity: source.refresh.prefillQuantity,
          post: post(),
        }),
      )
    } catch {
      toast.error(`${field.label} could not be refreshed`)
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 && (
        <ul
          className="flex flex-wrap gap-1.5"
          aria-label={`${field.label}: picked`}
        >
          {value.map((entry, index) => {
            const label = labelFor(entry, source)
            return (
              <li
                key={index}
                className="flex max-w-full items-center gap-1 rounded-md border bg-muted/60 py-0.5 pr-0.5 pl-2 text-sm"
              >
                <span className="truncate">{label || '—'}</span>
                {!field.readOnly && (
                  <button
                    type="button"
                    className="rounded p-0.5 text-muted-foreground hover:bg-background hover:text-foreground"
                    aria-label={`Remove ${label}`}
                    onClick={() =>
                      onChange(value.filter((_, other) => other !== index))
                    }
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          {source.mode === 'autocomplete' ? (
            <Search
              id={id}
              describedBy={describedBy}
              invalid={invalid}
              disabled={field.readOnly || (full && !single)}
              placeholder={
                full && !single
                  ? `${field.maxLength} at most`
                  : field.placeholder || 'Search…'
              }
              source={source}
              picked={value}
              post={post}
              onPick={add}
              onFocus={onFocus}
              onBlur={onBlur}
            />
          ) : (
            <AddSelect
              id={id}
              describedBy={describedBy}
              invalid={invalid}
              disabled={field.readOnly || (full && !single)}
              placeholder={
                full && !single ? `${field.maxLength} at most` : 'Add…'
              }
              choices={source.choices.filter(
                (choice) =>
                  !value.some((entry) => sameEntry(entry, choice.value)),
              )}
              onPick={add}
              onFocus={onFocus}
              onBlur={onBlur}
            />
          )}
        </div>
        {source.refresh && !field.readOnly && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            title="Fill again from the source"
            aria-label={`Fill ${field.label} again from the source`}
            disabled={refreshing}
            onClick={refresh}
          >
            <RefreshCw className={cn(refreshing && 'animate-spin')} />
          </Button>
        )}
      </div>
    </div>
  )
}

type AddProps = {
  id: string
  describedBy?: string
  invalid: boolean
  disabled: boolean
  placeholder: string
  onPick: (entry: unknown) => void
  onFocus: () => void
  onBlur: () => void
}

function AddSelect({
  choices,
  id,
  describedBy,
  invalid,
  disabled,
  placeholder,
  onPick,
  onFocus,
  onBlur,
}: AddProps & {choices: Choice[]}) {
  return (
    // remounted after each pick, so that it shows its placeholder again
    <Select
      value=""
      disabled={disabled || choices.length === 0}
      onValueChange={(next) => onPick(choices[Number(next)].value)}
    >
      <SelectTrigger
        id={id}
        className="w-full"
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onFocus={onFocus}
        onBlur={onBlur}
      >
        <SelectValue
          placeholder={
            choices.length === 0 ? 'Nothing left to add' : placeholder
          }
        />
      </SelectTrigger>
      <SelectContent position="popper" className="z-[1100]">
        {choices.map((choice, position) => (
          <SelectItem key={position} value={String(position)}>
            {choice.label || '—'}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

// Searches the source's entries as the user types: in the list, or at the
// source's URL from 3 characters, as the classic form did
function Search({
  source,
  picked,
  post,
  id,
  describedBy,
  invalid,
  disabled,
  placeholder,
  onPick,
  onFocus,
  onBlur,
}: AddProps & {
  source: Source
  picked: unknown[]
  post: FieldProps['post']
}) {
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [remote, setRemote] = useState<Choice[]>([])
  const [loading, setLoading] = useState(false)
  const query = useDebounced(text.trim(), 250)
  const listId = `${id}-results`
  const blurTimer = useRef<number | null>(null)

  useEffect(() => {
    if (!source.remote || query.length < 3) {
      setRemote([])
      return
    }
    const controller = new AbortController()
    setLoading(true)
    searchRemote(fillUrl(source.remote, post()), query, controller.signal)
      .then((entries) =>
        setRemote(
          entries.map((entry) => ({
            value: entry,
            label: labelOf(entry, source.display),
          })),
        ),
      )
      .catch((error: Error) => {
        if (error.name !== 'AbortError') setRemote([])
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [query, source.remote, source.display, post])

  const results = useMemo(() => {
    const available = (entries: Choice[]) =>
      entries.filter(
        (choice) => !picked.some((entry) => sameEntry(entry, choice.value)),
      )
    if (source.remote) return available(remote).slice(0, 20)
    const needle = text.trim().toLowerCase()
    if (!needle) return []
    return available(
      source.choices.filter((choice) =>
        choice.label.toLowerCase().includes(needle),
      ),
    ).slice(0, 20)
  }, [source, remote, text, picked])

  const pick = (choice: Choice) => {
    onPick(choice.value)
    setText('')
    setRemote([])
    setActive(0)
  }

  const showList = open && text.trim() !== '' && !disabled

  return (
    <div className="relative">
      <Input
        id={id}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        autoComplete="off"
        disabled={disabled}
        placeholder={placeholder}
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          setActive(0)
          setOpen(true)
        }}
        onFocus={() => {
          setOpen(true)
          onFocus()
        }}
        onBlur={() => {
          // a click in the list lands before the list closes
          blurTimer.current = window.setTimeout(() => setOpen(false), 150)
          onBlur()
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setActive((index) => Math.min(index + 1, results.length - 1))
          } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            setActive((index) => Math.max(index - 1, 0))
          } else if (event.key === 'Enter') {
            event.preventDefault()
            if (results[active]) pick(results[active])
          } else if (event.key === 'Escape') {
            setOpen(false)
          }
        }}
      />
      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute top-full right-0 left-0 z-[1100] mt-1 max-h-60 overflow-y-auto rounded-md border bg-popover p-1 text-sm shadow-md"
        >
          {loading && results.length === 0 && (
            <li className="flex items-center gap-2 px-2 py-1.5 text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" /> Searching…
            </li>
          )}
          {!loading && results.length === 0 && (
            <li className="px-2 py-1.5 text-muted-foreground">
              {source.remote && text.trim().length < 3
                ? 'Type 3 characters or more'
                : 'No match'}
            </li>
          )}
          {results.map((choice, index) => (
            <li
              key={index}
              role="option"
              aria-selected={index === active}
              className={cn(
                'cursor-pointer truncate rounded-sm px-2 py-1.5',
                index === active && 'bg-accent text-accent-foreground',
              )}
              onMouseEnter={() => setActive(index)}
              onMouseDown={(event) => {
                // keeps the focus in the input
                event.preventDefault()
                if (blurTimer.current) window.clearTimeout(blurTimer.current)
                pick(choice)
              }}
            >
              {choice.label || '—'}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

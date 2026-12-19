import {useState, type FormEvent} from 'react'
import {BookmarkPlus, X} from 'lucide-react'
import {toast} from 'sonner'

import {Button} from '@/components/ui/button'
import {Input} from '@/components/ui/input'
import {Popover, PopoverContent, PopoverTrigger} from '@/components/ui/popover'
import {operation} from '@/lib/api'
import type {SavedSearch} from './types'

interface Props {
  userId: string | number
  search: string
  initial: SavedSearch[]
  onRun: (search: string) => void
}

export function SavedSearches({userId, search, initial, onRun}: Props) {
  const [saved, setSaved] = useState(initial)
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(event: FormEvent) {
    event.preventDefault()
    const entry = {title: title.trim(), search}
    if (!entry.title) return
    setBusy(true)
    try {
      await operation('/abe/users/save-search', {id: String(userId), ...entry})
      setSaved((list) => [...list, entry])
      setTitle('')
      setOpen(false)
      toast.success(`Search “${entry.title}” saved`)
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function remove(entry: SavedSearch) {
    try {
      await operation('/abe/users/remove-search', {
        id: String(userId),
        ...entry,
      })
      setSaved((list) => list.filter((item) => item !== entry))
    } catch (error) {
      toast.error((error as Error).message)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {saved.map((entry, index) => (
        <span
          key={`${entry.title}-${index}`}
          className="inline-flex items-center rounded-md border bg-background text-sm shadow-xs"
        >
          <button
            type="button"
            className="px-2.5 py-1 hover:bg-accent hover:text-accent-foreground rounded-l-md"
            title={entry.search}
            onClick={() => onRun(entry.search)}
          >
            {entry.title}
          </button>
          <button
            type="button"
            className="border-l px-1.5 py-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive rounded-r-md"
            aria-label={`Remove the saved search ${entry.title}`}
            onClick={() => remove(entry)}
          >
            <X className="size-3.5" />
          </button>
        </span>
      ))}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" disabled={!search.trim()}>
            <BookmarkPlus />
            Bookmark this search
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-72">
          <form onSubmit={save} className="flex flex-col gap-3">
            <label className="text-sm font-medium" htmlFor="abe-search-title">
              Give it a short title
            </label>
            <Input
              id="abe-search-title"
              value={title}
              autoFocus
              placeholder="My search"
              onChange={(event) => setTitle(event.target.value)}
            />
            <Button type="submit" size="sm" disabled={busy || !title.trim()}>
              Save
            </Button>
          </form>
        </PopoverContent>
      </Popover>
    </div>
  )
}

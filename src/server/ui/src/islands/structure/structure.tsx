import {useEffect, useMemo, useRef, useState, type KeyboardEvent} from 'react'
import {
  ChevronRight,
  Folder as FolderIcon,
  FolderOpen,
  FolderPlus,
  MoreHorizontal,
  Pencil,
  Trash2,
} from 'lucide-react'
import {toast} from 'sonner'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {Button} from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {Input} from '@/components/ui/input'
import {ApiError, operation} from '@/lib/api'
import {cn} from '@/lib/utils'
import {allPaths, countFolders, join, nameError, nameOf, parentOf} from './tree'
import type {Folder, StructureProps} from './types'

// What is being typed in the tree: a new folder in `parent`, or the new name
// of the folder at `path`
type Draft =
  | {kind: 'add'; parent: string; name: string}
  | {kind: 'rename'; path: string; name: string}

const URL = '/abe/structure/'

export function Structure({folders: initial}: StructureProps) {
  const [folders, setFolders] = useState<Folder[]>(initial ?? [])
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(allPaths(initial ?? [])),
  )
  const [selected, setSelected] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState<string | null>(null)

  const total = useMemo(() => countFolders(folders), [folders])

  async function send(body: Record<string, string>, done: string) {
    setBusy(true)
    try {
      const result = (await operation(URL, body)) as {folders?: Folder[]}
      if (result.folders) setFolders(result.folders)
      toast.success(done)
      return true
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : String(error))
      return false
    } finally {
      setBusy(false)
    }
  }

  function startAdd(parent: string) {
    if (parent) setExpanded((open) => new Set(open).add(parent))
    setDraft({kind: 'add', parent, name: ''})
  }

  async function saveDraft() {
    if (!draft || busy) return
    const name = draft.name.trim()
    if (draft.kind === 'add') {
      const error = nameError(folders, draft.parent, name)
      if (error) return toast.error(error)
      const path = join(draft.parent, name)
      if (await send({type: 'add', folderPath: path}, `${path} created`)) {
        setDraft(null)
        setSelected(path)
      }
    } else {
      const parent = parentOf(draft.path)
      const current = nameOf(draft.path)
      if (name === current) return setDraft(null)
      const error = nameError(folders, parent, name, current)
      if (error) return toast.error(error)
      const path = join(parent, name)
      const ok = await send(
        {type: 'rename', oldFolderPath: draft.path, folderPath: path},
        `${draft.path} renamed to ${path}`,
      )
      if (ok) {
        setDraft(null)
        setSelected(path)
        // the open folders below it keep their place under the new name
        setExpanded(
          (open) =>
            new Set(
              [...open].map((entry) =>
                entry === draft.path || entry.startsWith(draft.path + '/')
                  ? path + entry.slice(draft.path.length)
                  : entry,
              ),
            ),
        )
      }
    }
  }

  async function remove(path: string) {
    if (await send({type: 'remove', folderPath: path}, `${path} deleted`)) {
      if (selected === path || selected.startsWith(path + '/')) setSelected('')
    }
    setRemoving(null)
  }

  function toggle(path: string) {
    setExpanded((open) => {
      const next = new Set(open)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  }

  const draftInput = (depth: number) =>
    draft && (
      <DraftRow
        depth={depth}
        value={draft.name}
        busy={busy}
        error={
          draft.name.trim()
            ? draft.kind === 'add'
              ? nameError(folders, draft.parent, draft.name)
              : nameError(
                  folders,
                  parentOf(draft.path),
                  draft.name,
                  nameOf(draft.path),
                )
            : null
        }
        placeholder={draft.kind === 'add' ? 'New folder name' : 'Folder name'}
        onChange={(name) => setDraft({...draft, name})}
        onSave={saveDraft}
        onCancel={() => setDraft(null)}
      />
    )

  function renderLevel(level: Folder[], parent: string, depth: number) {
    return (
      <>
        {level.map((folder) => {
          const path = join(parent, folder.name)
          const open = expanded.has(path)
          const renaming = draft?.kind === 'rename' && draft.path === path
          const addingHere = draft?.kind === 'add' && draft.parent === path
          const hasChildren = folder.children.length > 0 || addingHere
          return (
            <li
              key={path}
              role="treeitem"
              aria-expanded={hasChildren ? open : undefined}
              aria-selected={selected === path}
            >
              {renaming ? (
                draftInput(depth)
              ) : (
                <FolderRow
                  folder={folder}
                  depth={depth}
                  open={open}
                  hasChildren={hasChildren}
                  selected={selected === path}
                  onSelect={() => setSelected(path)}
                  onToggle={() => toggle(path)}
                  onAdd={() => startAdd(path)}
                  onRename={() =>
                    setDraft({kind: 'rename', path, name: folder.name})
                  }
                  onRemove={() => setRemoving(path)}
                />
              )}
              {hasChildren && open && (
                <ul role="group">
                  {renderLevel(folder.children, path, depth + 1)}
                  {addingHere && <li>{draftInput(depth + 1)}</li>}
                </ul>
              )}
            </li>
          )
        })}
      </>
    )
  }

  const removingCount = removing
    ? countFolders(findFolder(folders, removing)?.children ?? [])
    : 0

  return (
    <div className="mx-auto max-w-4xl p-6 text-sm">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Structure</h1>
          <p className="text-muted-foreground mt-1 max-w-2xl">
            The folders your posts are created in: by language, by section or by
            category. {total} {total === 1 ? 'folder' : 'folders'}.
          </p>
        </div>
        <Button
          onClick={() => startAdd(selected)}
          disabled={busy || draft !== null}
        >
          <FolderPlus />
          {selected ? `New folder in ${nameOf(selected)}` : 'New folder'}
        </Button>
      </div>

      <div className="bg-card rounded-lg border p-2 shadow-xs">
        {folders.length === 0 && !draft ? (
          <div className="text-muted-foreground flex flex-col items-center gap-3 py-10">
            <FolderIcon className="size-8 opacity-40" />
            <p>No folder yet.</p>
            <Button variant="outline" onClick={() => startAdd('')}>
              <FolderPlus />
              Create the first folder
            </Button>
          </div>
        ) : (
          <ul
            role="tree"
            aria-label="Structure folders"
            onClick={(event) => {
              if (event.target === event.currentTarget) setSelected('')
            }}
          >
            {renderLevel(folders, '', 0)}
            {draft?.kind === 'add' && draft.parent === '' && (
              <li>{draftInput(0)}</li>
            )}
          </ul>
        )}
      </div>
      {selected && (
        <p className="text-muted-foreground mt-2 text-xs">
          Selected: <span className="font-mono">{selected}</span>.{' '}
          <button
            type="button"
            className="underline underline-offset-2"
            onClick={() => setSelected('')}
          >
            Clear
          </button>
        </p>
      )}

      <AlertDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {removing}?</AlertDialogTitle>
            <AlertDialogDescription>
              {removingCount > 0
                ? `Its ${removingCount} ${removingCount === 1 ? 'subfolder is' : 'subfolders are'} deleted with it. `
                : ''}
              New posts can no longer be created in it. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={busy}
              onClick={() => removing && remove(removing)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function findFolder(folders: Folder[], path: string): Folder | null {
  let level = folders
  let found: Folder | null = null
  for (const name of path.split('/')) {
    found = level.find((folder) => folder.name === name) ?? null
    if (!found) return null
    level = found.children
  }
  return found
}

const indent = (depth: number) => ({paddingLeft: `${depth * 1.25 + 0.25}rem`})

function FolderRow({
  folder,
  depth,
  open,
  hasChildren,
  selected,
  onSelect,
  onToggle,
  onAdd,
  onRename,
  onRemove,
}: {
  folder: Folder
  depth: number
  open: boolean
  hasChildren: boolean
  selected: boolean
  onSelect: () => void
  onToggle: () => void
  onAdd: () => void
  onRename: () => void
  onRemove: () => void
}) {
  const Icon = hasChildren && open ? FolderOpen : FolderIcon
  return (
    <div
      className={cn(
        'group flex h-9 items-center gap-1 rounded-md pr-1',
        selected ? 'bg-accent text-accent-foreground' : 'hover:bg-muted/60',
      )}
      style={indent(depth)}
    >
      <button
        type="button"
        aria-label={open ? `Collapse ${folder.name}` : `Expand ${folder.name}`}
        className={cn(
          'text-muted-foreground hover:text-foreground flex size-6 items-center justify-center rounded',
          !hasChildren && 'invisible',
        )}
        onClick={onToggle}
        tabIndex={-1}
      >
        <ChevronRight
          className={cn('size-4 transition-transform', open && 'rotate-90')}
        />
      </button>
      <button
        type="button"
        className="text-foreground flex min-w-0 flex-1 items-center gap-2 bg-transparent text-left"
        onClick={onSelect}
        onDoubleClick={onRename}
        onKeyDown={(event) => {
          if (event.key === 'F2') onRename()
          if (event.key === 'ArrowRight' && hasChildren && !open) onToggle()
          if (event.key === 'ArrowLeft' && open) onToggle()
        }}
      >
        <Icon className="text-primary size-4 shrink-0" />
        <span className="truncate">{folder.name}</span>
        {folder.children.length > 0 && (
          <span className="text-muted-foreground text-xs">
            {folder.children.length}
          </span>
        )}
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-7 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100"
            aria-label={`Actions for ${folder.name}`}
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        {/* the new name's input takes the focus, not the menu's button */}
        <DropdownMenuContent
          align="end"
          onCloseAutoFocus={(event) => event.preventDefault()}
        >
          <DropdownMenuItem onSelect={onAdd}>
            <FolderPlus />
            New subfolder
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={onRename}>
            <Pencil />
            Rename
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={onRemove}>
            <Trash2 />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

function DraftRow({
  depth,
  value,
  busy,
  error,
  placeholder,
  onChange,
  onSave,
  onCancel,
}: {
  depth: number
  value: string
  busy: boolean
  error: string | null
  placeholder: string
  onChange: (value: string) => void
  onSave: () => void
  onCancel: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  // after the menu that opened it has closed and given the focus back
  useEffect(() => {
    const timer = setTimeout(() => {
      input.current?.focus()
      // a rename starts with the current name selected, ready to be replaced
      input.current?.select()
    }, 0)
    return () => clearTimeout(timer)
  }, [])

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault()
      onSave()
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      onCancel()
    }
  }
  return (
    <div className="py-1 pr-1" style={indent(depth)}>
      <div className="flex items-center gap-2 pl-7">
        <FolderIcon className="text-primary size-4 shrink-0" />
        <Input
          ref={input}
          value={value}
          placeholder={placeholder}
          aria-label={placeholder}
          aria-invalid={error ? true : undefined}
          disabled={busy}
          className="h-8 max-w-xs"
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={onKeyDown}
        />
        <Button size="sm" onClick={onSave} disabled={busy || !!error}>
          Save
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </div>
      {error && <p className="text-destructive mt-1 pl-13 text-xs">{error}</p>}
    </div>
  )
}

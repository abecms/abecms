import {useCallback, useEffect, useMemo, useState} from 'react'
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  Search,
} from 'lucide-react'
import {toast} from 'sonner'

import {Badge} from '@/components/ui/badge'
import {Button} from '@/components/ui/button'
import {Input} from '@/components/ui/input'
import {Skeleton} from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {Tooltip, TooltipContent, TooltipTrigger} from '@/components/ui/tooltip'
import {api} from '@/lib/api'
import {formatDateTime, formatDay} from '@/lib/format'
import {
  clampPage,
  pageCount,
  paginateQuery,
  SORTABLE,
  type SortKey,
} from '@/lib/paginate'
import {useDebounced} from '@/lib/use-debounced'
import {RowActions} from './row-actions'
import {SavedSearches} from './saved-searches'
import type {Page, Post, PostListProps, WorkflowStep} from './types'

const PAGE_SIZE = 50
const STORAGE = 'abe:post-list'

interface Saved {
  search: string
  sorting: SortingState
  page: number
}

function restore(): Saved {
  const fallback = {search: '', sorting: [{id: 'date', desc: true}], page: 0}
  try {
    return {...fallback, ...JSON.parse(localStorage.getItem(STORAGE) || '{}')}
  } catch {
    return fallback
  }
}

function step(post: Post, name: string): WorkflowStep | undefined {
  const value = post[name]
  return value && typeof value === 'object'
    ? (value as WorkflowStep)
    : undefined
}

// the cell of a workflow step: a check once published, the step's name while
// the post waits in it
function WorkflowCell({post, name}: {post: Post; name: string}) {
  const current = step(post, name)
  if (name === 'publish' && current) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <a
            href={`/abe/editor${current.link ?? post.abe_meta.link}`}
            className="inline-flex size-6 items-center justify-center rounded-full bg-success/15 text-success"
            aria-label={`Published ${formatDateTime(current.date)}`}
          >
            <Check className="size-3.5" />
          </a>
        </TooltipTrigger>
        <TooltipContent>
          Published {formatDateTime(current.date)}
        </TooltipContent>
      </Tooltip>
    )
  }
  if (name !== 'publish' && post.abe_meta.status === name) {
    return (
      <a href={`/abe/editor${current?.link ?? post.abe_meta.link}`}>
        <Badge variant="secondary" title={formatDateTime(current?.date)}>
          {name}
        </Badge>
      </a>
    )
  }
  return null
}

function SortHeader({
  label,
  sorted,
  onClick,
}: {
  label: string
  sorted: false | 'asc' | 'desc'
  onClick: () => void
}) {
  const Icon =
    sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ArrowUpDown
  return (
    <Button
      variant="ghost"
      size="sm"
      className="-ml-3 h-8 data-[sorted=false]:text-muted-foreground"
      data-sorted={sorted !== false}
      onClick={onClick}
    >
      {label}
      <Icon className="size-3.5" />
    </Button>
  )
}

export function PostList(props: PostListProps) {
  const workflow = useMemo(() => props.workflow ?? [], [props.workflow])
  const initial = useMemo(restore, [])
  const [search, setSearch] = useState(initial.search)
  const [sorting, setSorting] = useState<SortingState>(initial.sorting)
  const [page, setPage] = useState(initial.page)
  const [result, setResult] = useState<Page | null>(null)
  const [loading, setLoading] = useState(true)
  const [reload, setReload] = useState(0)
  const query = useDebounced(search)

  useEffect(() => {
    localStorage.setItem(STORAGE, JSON.stringify({search, sorting, page}))
  }, [search, sorting, page])

  useEffect(() => {
    const controller = new AbortController()
    const sort = (sorting[0]?.id ?? 'date') as SortKey
    setLoading(true)
    api<Page>(
      '/abe/paginate?' +
        paginateQuery({
          page,
          pageSize: PAGE_SIZE,
          sort: sort in SORTABLE ? sort : 'date',
          desc: sorting[0]?.desc ?? true,
          search: query,
        }),
      {signal: controller.signal},
    )
      .then((page) => {
        setResult(page)
        setPage((current) =>
          clampPage(current, page.recordsFiltered, PAGE_SIZE),
        )
        setLoading(false)
      })
      .catch((error: Error) => {
        if (controller.signal.aborted) return
        toast.error(`The posts could not be loaded: ${error.message}`)
        setLoading(false)
      })
    return () => controller.abort()
  }, [query, sorting, page, reload])

  const refresh = useCallback(() => setReload((n) => n + 1), [])

  const columns = useMemo<ColumnDef<Post>[]>(
    () => [
      {
        id: 'index',
        header: '#',
        cell: ({row}) => (
          <span className="text-muted-foreground tabular-nums">
            {page * PAGE_SIZE + row.index + 1}
          </span>
        ),
      },
      {
        id: 'link',
        enableSorting: true,
        header: 'Path',
        cell: ({row}) => (
          <a
            href={`/abe/editor${row.original.abe_meta.link}`}
            title={row.original.name ?? row.original.abe_meta.link}
            className="font-medium text-foreground hover:text-primary hover:underline"
          >
            {row.original.abe_meta.link}
          </a>
        ),
      },
      {
        id: 'template',
        enableSorting: true,
        header: 'Template',
        cell: ({row}) => (
          <span className="text-muted-foreground">
            {row.original.abe_meta.template}
          </span>
        ),
      },
      {
        id: 'date',
        enableSorting: true,
        header: 'Date',
        cell: ({row}) => (
          <span className="whitespace-nowrap tabular-nums">
            {formatDay(row.original.date)}
          </span>
        ),
      },
      ...workflow.map<ColumnDef<Post>>((name) => ({
        id: `workflow:${name}`,
        header: name,
        cell: ({row}) => <WorkflowCell post={row.original} name={name} />,
      })),
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({row}) => <RowActions post={row.original} onDone={refresh} />,
      },
    ],
    [workflow, page, refresh],
  )

  const table = useReactTable({
    data: result?.data ?? [],
    columns,
    state: {sorting},
    manualSorting: true,
    manualPagination: true,
    enableSortingRemoval: false,
    enableSorting: false,
    onSortingChange: (updater) => {
      setSorting(updater)
      setPage(0)
    },
    getCoreRowModel: getCoreRowModel(),
  })

  const filtered = result?.recordsFiltered ?? 0
  const total = result?.recordsTotal ?? 0
  const pages = pageCount(filtered, PAGE_SIZE)
  const first = filtered === 0 ? 0 : page * PAGE_SIZE + 1
  const last = Math.min(filtered, (page + 1) * PAGE_SIZE)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <div className="relative max-w-xl">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            aria-label="Search the posts"
            placeholder="Search by path, template or name"
            className="h-10 bg-background pl-9"
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(0)
            }}
          />
        </div>
        <SavedSearches
          userId={props.userId ?? ''}
          search={search}
          initial={props.savedSearches ?? []}
          onRun={(value) => {
            setSearch(value)
            setPage(0)
          }}
        />
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-xs">
        <Table>
          <TableHeader className="bg-muted/50">
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => {
                  const id = header.column.id
                  const sortable = id in SORTABLE
                  return (
                    <TableHead
                      key={header.id}
                      className={
                        id.startsWith('workflow:')
                          ? 'text-center capitalize'
                          : id === 'index'
                            ? 'w-12'
                            : id === 'actions'
                              ? 'w-12'
                              : undefined
                      }
                    >
                      {sortable ? (
                        <SortHeader
                          label={String(header.column.columnDef.header)}
                          sorted={
                            sorting[0]?.id === id
                              ? sorting[0].desc
                                ? 'desc'
                                : 'asc'
                              : false
                          }
                          onClick={() => {
                            setSorting([
                              {
                                id,
                                desc:
                                  sorting[0]?.id === id
                                    ? !sorting[0].desc
                                    : id === 'date',
                              },
                            ])
                            setPage(0)
                          }}
                        />
                      ) : (
                        flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )
                      )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {result == null ? (
              Array.from({length: 8}, (_, index) => (
                <TableRow key={index}>
                  {columns.map((column, cell) => (
                    <TableCell key={cell}>
                      <Skeleton className="h-4 w-full" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : table.getRowModel().rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center text-muted-foreground"
                >
                  {query ? `No post matches “${query}”.` : 'No post yet.'}
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.original.abe_meta.link + row.index}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={
                        cell.column.id.startsWith('workflow:')
                          ? 'text-center [&>*]:mx-auto'
                          : undefined
                      }
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <span aria-live="polite">
          {loading && result != null
            ? 'Loading…'
            : filtered === total
              ? `${first}–${last} of ${total} posts`
              : `${first}–${last} of ${filtered} posts (${total} in all)`}
        </span>
        <div className="flex items-center gap-2">
          <span className="tabular-nums">
            Page {page + 1} of {pages}
          </span>
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            aria-label="Previous page"
            disabled={page === 0}
            onClick={() => setPage((current) => current - 1)}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            aria-label="Next page"
            disabled={page + 1 >= pages}
            onClick={() => setPage((current) => current + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  )
}

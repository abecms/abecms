import {useMemo, useState} from 'react'
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  MoreHorizontal,
  Pencil,
  Search,
  Trash2,
  UserPlus,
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
import {Badge} from '@/components/ui/badge'
import {Button} from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {Input} from '@/components/ui/input'
import {Switch} from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {operation} from '@/lib/api'
import {MemberDialog} from './member-dialog'
import type {Member, MembersProps} from './types'

function initials(member: Member) {
  const words = (member.name || member.username).trim().split(/\s+/)
  return (words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')
}

function SortButton({
  label,
  sorted,
  onClick,
}: {
  label: string
  sorted: false | 'asc' | 'desc'
  onClick: (event: unknown) => void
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

export function Members(props: MembersProps) {
  const roles = useMemo(() => props.roles ?? [], [props.roles])
  const can = props.can ?? {
    add: false,
    update: false,
    remove: false,
    activate: false,
  }
  const self = String(props.currentUserId ?? '')
  const [members, setMembers] = useState<Member[]>(props.users ?? [])
  const [search, setSearch] = useState('')
  const [sorting, setSorting] = useState<SortingState>([
    {id: 'username', desc: false},
  ])
  const [editing, setEditing] = useState<Member | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [removing, setRemoving] = useState<Member | null>(null)
  const [busy, setBusy] = useState(false)

  function replace(member: Member) {
    setMembers((list) => {
      const index = list.findIndex(
        (item) => String(item.id) === String(member.id),
      )
      if (index === -1) return [...list, member]
      const next = list.slice()
      next[index] = member
      return next
    })
  }

  async function toggle(member: Member, active: boolean) {
    const previous = member.actif
    replace({...member, actif: active ? 1 : 0})
    try {
      await operation(`/abe/users/${active ? 'activate' : 'deactivate'}`, {
        id: String(member.id),
      })
      toast.success(
        `${member.username} ${active ? 'activated' : 'deactivated'}`,
      )
    } catch (error) {
      replace({...member, actif: previous})
      toast.error((error as Error).message)
    }
  }

  async function remove() {
    if (!removing) return
    setBusy(true)
    try {
      await operation('/abe/users/remove', {id: String(removing.id)})
      setMembers((list) =>
        list.filter((item) => String(item.id) !== String(removing.id)),
      )
      toast.success(`${removing.username} deleted`)
      setRemoving(null)
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const columns = useMemo<ColumnDef<Member>[]>(() => {
    const list: ColumnDef<Member>[] = [
      {
        id: 'username',
        // searched and sorted on the name and the username together
        accessorFn: (member) => `${member.name} ${member.username}`.trim(),
        header: 'Member',
        cell: ({row}) => {
          const member = row.original
          return (
            <div className="flex items-center gap-3">
              <span
                aria-hidden
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-medium text-accent-foreground uppercase"
              >
                {initials(member)}
              </span>
              <div className="min-w-0">
                <div className="truncate font-medium">
                  {member.name || member.username}
                  {String(member.id) === self && (
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      (you)
                    </span>
                  )}
                </div>
                <div className="truncate text-sm text-muted-foreground">
                  @{member.username}
                </div>
              </div>
            </div>
          )
        },
      },
      {
        id: 'email',
        accessorFn: (member) => member.email,
        header: 'Email',
        cell: ({row}) => (
          <a
            href={`mailto:${row.original.email}`}
            className="text-muted-foreground hover:text-primary hover:underline"
          >
            {row.original.email}
          </a>
        ),
      },
      {
        id: 'role',
        accessorFn: (member) => member.role,
        header: 'Role',
        cell: ({row}) => (
          <Badge variant="outline" className="capitalize">
            {row.original.role}
          </Badge>
        ),
      },
      {
        id: 'actif',
        accessorFn: (member) => member.actif,
        header: 'Active',
        enableGlobalFilter: false,
        cell: ({row}) => {
          const member = row.original
          const own = String(member.id) === self
          return (
            <Switch
              checked={member.actif === 1}
              disabled={!can.activate || own}
              aria-label={`${member.username} can log in`}
              title={own ? 'You cannot deactivate yourself' : undefined}
              onCheckedChange={(checked) => toggle(member, checked)}
            />
          )
        },
      },
    ]
    if (can.update || can.remove) {
      list.push({
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        enableSorting: false,
        cell: ({row}) => {
          const member = row.original
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label={`Actions for ${member.username}`}
                >
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {can.update && (
                  <DropdownMenuItem
                    onSelect={() => {
                      setEditing(member)
                      setDialogOpen(true)
                    }}
                  >
                    <Pencil />
                    Edit
                  </DropdownMenuItem>
                )}
                {can.update && can.remove && <DropdownMenuSeparator />}
                {can.remove && (
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={String(member.id) === self}
                    onSelect={() => setRemoving(member)}
                  >
                    <Trash2 />
                    Delete
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )
        },
      })
    }
    return list
  }, [can, self])

  const table = useReactTable({
    data: members,
    columns,
    state: {sorting, globalFilter: search},
    onSortingChange: setSorting,
    onGlobalFilterChange: setSearch,
    globalFilterFn: 'includesString',
    getRowId: (member) => String(member.id),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  })

  const rows = table.getRowModel().rows
  const active = members.filter((member) => member.actif === 1).length

  return (
    <div className="flex flex-col gap-6 py-2">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Members</h1>
          <p className="text-sm text-muted-foreground">
            {members.length} {members.length === 1 ? 'member' : 'members'},{' '}
            {active} active. Roles decide what each one can do.
          </p>
        </div>
        {can.add && (
          <Button
            onClick={() => {
              setEditing(null)
              setDialogOpen(true)
            }}
          >
            <UserPlus />
            Add member
          </Button>
        )}
      </div>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={search}
          aria-label="Search the members"
          placeholder="Search by name, email or role"
          className="h-10 bg-background pl-9"
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-xs">
        <Table>
          <TableHeader className="bg-muted/50">
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    className={
                      header.column.id === 'actions' ? 'w-12' : undefined
                    }
                  >
                    {header.column.getCanSort() ? (
                      <SortButton
                        label={String(header.column.columnDef.header)}
                        sorted={header.column.getIsSorted()}
                        onClick={
                          header.column.getToggleSortingHandler() ?? (() => {})
                        }
                      />
                    ) : (
                      flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )
                    )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center text-muted-foreground"
                >
                  {search ? `No member matches “${search}”.` : 'No member yet.'}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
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

      <MemberDialog
        member={editing}
        open={dialogOpen}
        roles={roles}
        onOpenChange={setDialogOpen}
        onSaved={replace}
      />

      <AlertDialog
        open={removing != null}
        onOpenChange={(open) => !open && !busy && setRemoving(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {removing?.username}?</AlertDialogTitle>
            <AlertDialogDescription>
              They will no longer be able to log in. Their posts are kept. This
              cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={busy}
              onClick={(event) => {
                event.preventDefault()
                remove()
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

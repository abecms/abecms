import {useState} from 'react'
import {EyeOff, MoreHorizontal, Pencil, Trash2} from 'lucide-react'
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
import {operation} from '@/lib/api'
import type {Post} from './types'

type Action = 'unpublish' | 'delete'

const ACTIONS = {
  unpublish: {
    title: 'Unpublish this post?',
    text: 'It will be removed from the public site and kept as a draft.',
    confirm: 'Unpublish',
    done: 'unpublished',
    url: (post: Post) => `/abe/operations/unpublish${post.abe_meta.link}`,
  },
  delete: {
    title: 'Delete this post?',
    text: 'All its revisions will be deleted. This cannot be undone.',
    confirm: 'Delete',
    done: 'deleted',
    url: (post: Post) =>
      `/abe/operations/delete/${post.abe_meta.status}${post.abe_meta.link}`,
  },
} as const

export function RowActions({post, onDone}: {post: Post; onDone: () => void}) {
  const [action, setAction] = useState<Action | null>(null)
  const [busy, setBusy] = useState(false)
  const current = action ? ACTIONS[action] : null

  async function run() {
    if (!action) return
    setBusy(true)
    try {
      await operation(ACTIONS[action].url(post))
      toast.success(`${post.abe_meta.link} ${ACTIONS[action].done}`)
      setAction(null)
      onDone()
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label={`Actions for ${post.abe_meta.link}`}
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild>
            <a href={`/abe/editor${post.abe_meta.link}`}>
              <Pencil />
              Edit
            </a>
          </DropdownMenuItem>
          {post.publish != null && (
            <DropdownMenuItem onSelect={() => setAction('unpublish')}>
              <EyeOff />
              Unpublish
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => setAction('delete')}
          >
            <Trash2 />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog
        open={current != null}
        onOpenChange={(open) => !open && !busy && setAction(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{current?.title}</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-mono text-foreground">
                {post.abe_meta.link}
              </span>
              <br />
              {current?.text}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              variant={action === 'delete' ? 'destructive' : 'default'}
              onClick={(event) => {
                event.preventDefault()
                run()
              }}
            >
              {current?.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

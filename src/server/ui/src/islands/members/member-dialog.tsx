import {useEffect, useState, type FormEvent} from 'react'
import {toast} from 'sonner'

import {Button} from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {Input} from '@/components/ui/input'
import {Label} from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {operation} from '@/lib/api'
import type {Member} from './types'

interface Props {
  // the member to edit, or null to add one
  member: Member | null
  open: boolean
  roles: string[]
  onOpenChange: (open: boolean) => void
  onSaved: (member: Member) => void
}

type Fields = {
  username: string
  name: string
  email: string
  password: string
  role: string
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validate(fields: Fields, adding: boolean) {
  const errors: Partial<Record<keyof Fields, string>> = {}
  if (!fields.username.trim()) errors.username = 'Enter a username'
  if (!fields.name.trim()) errors.name = 'Enter a name'
  if (!EMAIL.test(fields.email.trim())) errors.email = 'Enter a valid email'
  if (adding && !fields.password) errors.password = 'Enter a password'
  if (!fields.role) errors.role = 'Choose a role'
  return errors
}

export function MemberDialog({
  member,
  open,
  roles,
  onOpenChange,
  onSaved,
}: Props) {
  const adding = member == null
  const [fields, setFields] = useState<Fields>(empty())
  const [errors, setErrors] = useState<Partial<Record<keyof Fields, string>>>(
    {},
  )
  const [busy, setBusy] = useState(false)

  function empty(): Fields {
    return {
      username: member?.username ?? '',
      name: member?.name ?? '',
      email: member?.email ?? '',
      password: '',
      role: member?.role ?? '',
    }
  }

  useEffect(() => {
    if (open) {
      setFields(empty())
      setErrors({})
    }
  }, [open, member])

  function set<K extends keyof Fields>(key: K, value: Fields[K]) {
    setFields((current) => ({...current, [key]: value}))
    setErrors((current) => ({...current, [key]: undefined}))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found = validate(fields, adding)
    setErrors(found)
    if (Object.values(found).some(Boolean)) return
    const data = {
      username: fields.username.trim(),
      name: fields.name.trim(),
      email: fields.email.trim(),
      role: fields.role,
    }
    setBusy(true)
    try {
      if (adding) {
        const result = (await operation('/abe/users/add', {
          ...data,
          password: fields.password,
        })) as {user?: Member}
        onSaved(result.user ?? {...data, id: '', actif: 0})
        toast.success(
          `${data.username} added, inactive until you activate them`,
        )
      } else {
        await operation('/abe/users/update', {...data, id: String(member.id)})
        onSaved({...member, ...data})
        toast.success(`${data.username} updated`)
      }
      onOpenChange(false)
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const field = (key: keyof Fields, label: string, type = 'text') => (
    <div className="grid gap-1.5">
      <Label htmlFor={`member-${key}`}>{label}</Label>
      <Input
        id={`member-${key}`}
        type={type}
        value={fields[key]}
        autoComplete={type === 'password' ? 'new-password' : 'off'}
        aria-invalid={errors[key] ? true : undefined}
        onChange={(event) => set(key, event.target.value)}
      />
      {errors[key] && <p className="text-sm text-destructive">{errors[key]}</p>}
    </div>
  )

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-5" noValidate>
          <DialogHeader>
            <DialogTitle>
              {adding ? 'Add a member' : `Edit ${member.username}`}
            </DialogTitle>
            <DialogDescription>
              {adding
                ? 'The member starts inactive: activate them to let them log in.'
                : 'Changing the role logs the member out of their other sessions.'}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            {field('username', 'Username')}
            {field('name', 'Name')}
            {field('email', 'Email', 'email')}
            {adding && field('password', 'Password', 'password')}
            <div className="grid gap-1.5">
              <Label htmlFor="member-role">Role</Label>
              <Select
                value={fields.role}
                onValueChange={(value) => set('role', value)}
              >
                <SelectTrigger id="member-role" className="w-full">
                  <SelectValue placeholder="Choose a role" />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((role) => (
                    <SelectItem key={role} value={role}>
                      {role}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.role && (
                <p className="text-sm text-destructive">{errors.role}</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {adding ? 'Add member' : 'Save'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

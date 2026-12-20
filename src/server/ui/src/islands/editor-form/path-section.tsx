import {useMemo, useState} from 'react'
import {Copy, FilePlus, FolderInput, LoaderCircle} from 'lucide-react'
import {toast} from 'sonner'

import {Button} from '@/components/ui/button'
import {Label} from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {FormField} from './fields'
import {folderLevels, linkOf, postPath} from './path'
import {movePost} from './requests'
import type {PathSection as Path, Post} from './types'
import {
  applyValues,
  emptyValue,
  initialValues,
  isEmpty,
  type FieldValue,
  type Values,
} from './values'

const ROOT = '__root__'

const FAILED = {
  create: 'The post could not be created',
  duplicate: 'The post could not be duplicated',
  update: 'The post could not be moved',
}

type Props = {
  section: Path
  // the post with the form's values, for the sources that read it
  post: () => Post
  // the form has changes not saved yet
  dirty: () => boolean
}

type Operation = 'create' | 'duplicate' | 'update'

// The post's folders, template and name. Duplicating or moving the post
// makes a new post from its saved version; the manager's form, with no
// post yet (no link), creates one.
export function PathSection({section, post, dirty}: Props) {
  const [template, setTemplate] = useState(section.template ?? '')
  const [picked, setPicked] = useState(section.folders)
  // the fields of every template: templates share the keys they have in
  // common, as "name"
  const allFields = useMemo(
    () => section.templates.flatMap((entry) => entry.fields),
    [section],
  )
  const [values, setValues] = useState<Values>(() => initialValues(allFields))
  const [invalid, setInvalid] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState<Operation | null>(null)

  const current = section.templates.find((entry) => entry.name === template)
  const fields = current?.fields ?? []
  const {levels, picked: folders} = folderLevels(section.tree, picked)
  const path = current ? postPath(folders, current.slug, values) : ''
  const link = path ? linkOf(path, section.extension) : null

  const change = (key: string, value: FieldValue) => {
    setValues((previous) => ({...previous, [key]: value}))
    if (invalid.has(key) && !isEmpty(value)) {
      setInvalid((previous) => {
        const next = new Set(previous)
        next.delete(key)
        return next
      })
    }
  }

  const pickFolder = (level: number, name: string) =>
    setPicked([...folders.slice(0, level), ...(name === ROOT ? [] : [name])])

  const run = async (operation: Operation) => {
    if (!current) {
      toast.error('Choose a template')
      return
    }
    if (operation !== 'create' && dirty()) {
      toast.error(
        'Save the post first: the new post starts from its saved version',
      )
      return
    }
    const missing = fields.filter(
      (field) => field.required && isEmpty(values[field.key]),
    )
    if (missing.length > 0) {
      setInvalid(new Set(missing.map((field) => field.key)))
      toast.error(
        missing.length === 1
          ? `${missing[0].label} is required`
          : `${missing.length} required fields are empty`,
      )
      return
    }
    if (!path) {
      toast.error('The post needs a name')
      return
    }
    setBusy(operation)
    try {
      const changes = applyValues(
        {},
        fields,
        values,
        new Set(fields.map((field) => field.key)),
      )
      const next = await movePost(operation, path, {
        ...changes,
        ...(section.link == null ? {} : {oldFilePath: section.link}),
        abe_meta: {template},
      })
      window.location.href = `/abe/editor${next}`
    } catch (error) {
      setBusy(null)
      toast.error((error as Error).message || FAILED[operation])
    }
  }

  return (
    <section className="flex flex-col gap-4 rounded-lg border bg-card p-3 shadow-xs">
      <h3 className="text-sm font-semibold">{section.title}</h3>

      <div className="flex flex-col gap-2">
        <Label htmlFor="abe-path-template">Template</Label>
        <Select value={template} onValueChange={setTemplate}>
          <SelectTrigger id="abe-path-template" className="w-full">
            <SelectValue placeholder="Choose…" />
          </SelectTrigger>
          <SelectContent position="popper" className="z-[1100]">
            {section.templates.map((entry) => (
              <SelectItem key={entry.name} value={entry.name}>
                {entry.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {levels.map((options, level) => (
        <div key={level} className="flex flex-col gap-2">
          <Label htmlFor={`abe-path-level-${level}`}>
            {level === 0 ? 'Folder' : `Subfolder ${level}`}
          </Label>
          <Select
            value={folders[level] ?? ROOT}
            onValueChange={(name) => pickFolder(level, name)}
          >
            <SelectTrigger id={`abe-path-level-${level}`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" className="z-[1100]">
              <SelectItem value={ROOT}>
                {level === 0 ? 'Site root' : 'None'}
              </SelectItem>
              {options.map((folder) => (
                <SelectItem key={folder.name} value={folder.name}>
                  {folder.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ))}

      {fields.map((field) => (
        <FormField
          key={field.key}
          field={field}
          value={values[field.key] ?? emptyValue(field)}
          invalid={invalid.has(field.key)}
          onChange={(value) => change(field.key, value)}
          onFocus={() => {}}
          onBlur={() => {}}
          link={section.link ?? ''}
          post={post}
        />
      ))}

      <div className="flex flex-col gap-1 rounded-md bg-muted/60 px-3 py-2 text-sm">
        <span className="text-muted-foreground">
          {section.link == null ? 'URL' : 'New URL'}
        </span>
        <code className="break-all" data-testid="abe-path-link">
          {link ?? '…'}
        </code>
      </div>

      {(section.canCreate || section.canDuplicate || section.canUpdate) && (
        <div className="flex flex-wrap justify-end gap-2">
          {section.canCreate && (
            <Button
              size="sm"
              disabled={busy != null}
              onClick={() => run('create')}
            >
              {busy === 'create' ? (
                <LoaderCircle className="animate-spin" />
              ) : (
                <FilePlus />
              )}
              Create
            </Button>
          )}
          {section.canDuplicate && (
            <Button
              size="sm"
              variant="secondary"
              disabled={busy != null}
              onClick={() => run('duplicate')}
            >
              {busy === 'duplicate' ? (
                <LoaderCircle className="animate-spin" />
              ) : (
                <Copy />
              )}
              Duplicate
            </Button>
          )}
          {section.canUpdate && (
            <Button
              size="sm"
              disabled={
                busy != null ||
                (link === section.link && template === section.template)
              }
              onClick={() => run('update')}
            >
              {busy === 'update' ? (
                <LoaderCircle className="animate-spin" />
              ) : (
                <FolderInput />
              )}
              Move
            </Button>
          )}
        </div>
      )}
    </section>
  )
}

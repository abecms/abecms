import {useId, useRef, useState} from 'react'
import {
  CalendarDays,
  FileText,
  ImageIcon,
  Link2,
  LoaderCircle,
  Upload,
} from 'lucide-react'

import {Button} from '@/components/ui/button'
import {Checkbox} from '@/components/ui/checkbox'
import {Input} from '@/components/ui/input'
import {Label} from '@/components/ui/label'
import {RadioGroup, RadioGroupItem} from '@/components/ui/radio-group'
import {Textarea} from '@/components/ui/textarea'
import {cn} from '@/lib/utils'
import {upload} from './requests'
import {PluginField} from './plugin-field'
import {RichEditor} from './rich-editor'
import {SourceField} from './source-field'
import type {Field, Post} from './types'
import {
  DEFAULT_DATE_FORMAT,
  choices,
  dateEditable,
  type FieldValue,
  fromIsoDate,
  joinChoices,
  toIsoDate,
} from './values'

export type FieldProps = {
  field: Field
  value: FieldValue
  invalid: boolean
  onChange: (value: FieldValue) => void
  onFocus: () => void
  onBlur: () => void
  // the post's URL, where uploads go
  link: string
  // the post with the form's values, for the sources that read it
  post: () => Post
}

const ICONS = {
  link: Link2,
  image: ImageIcon,
  file: FileText,
  date: CalendarDays,
} as const

export function FormField(props: FieldProps) {
  const {field, value, invalid} = props
  const id = useId()
  const hintId = `${id}-hint`
  const text = typeof value === 'string' ? value : ''
  const picked = Array.isArray(value) ? value : []
  const isSource = field.type === 'source'
  const count = isSource ? picked.length : text.length
  const over = field.maxLength != null && count > field.maxLength
  const grouped = field.type === 'checkbox' || field.type === 'radio'

  return (
    <div className="flex flex-col gap-1.5" data-field={field.key}>
      <div className="flex items-baseline justify-between gap-2">
        {grouped ? (
          <span id={id} className="text-sm leading-none font-medium">
            {field.label}
            {field.required && <Required />}
          </span>
        ) : (
          <Label htmlFor={id}>
            {field.label}
            {field.required && <Required />}
          </Label>
        )}
        {field.maxLength != null && !(isSource && field.maxLength <= 1) && (
          <span
            className={cn(
              'text-xs tabular-nums',
              over ? 'text-destructive' : 'text-muted-foreground',
            )}
          >
            {count}/{field.maxLength}
          </span>
        )}
      </div>
      {isSource ? (
        <SourceField
          {...props}
          value={picked}
          id={id}
          describedBy={field.hint ? hintId : undefined}
        />
      ) : (
        <Control
          {...props}
          value={text}
          id={id}
          describedBy={field.hint ? hintId : undefined}
        />
      )}
      {field.type === 'image' && text && <Thumbnail src={text} />}
      {invalid && (
        <p className="text-xs text-destructive">This field is required.</p>
      )}
      {field.hint && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {field.hint}
        </p>
      )}
    </div>
  )
}

function Required() {
  return (
    <span className="ml-0.5 text-destructive" aria-hidden>
      *
    </span>
  )
}

function Thumbnail({src}: {src: string}) {
  return (
    <img
      src={src}
      alt=""
      className="mt-1 max-h-28 w-fit max-w-full rounded-md border object-contain"
      onError={(event) => {
        event.currentTarget.hidden = true
      }}
      onLoad={(event) => {
        event.currentTarget.hidden = false
      }}
    />
  )
}

type ControlProps = Omit<FieldProps, 'value'> & {
  value: string
  id: string
  describedBy?: string
}

function Control({
  field,
  value,
  invalid,
  onChange,
  onFocus,
  onBlur,
  link,
  id,
  describedBy,
}: ControlProps) {
  const common = {
    id,
    disabled: field.readOnly,
    'aria-invalid': invalid || undefined,
    'aria-describedby': describedBy,
    onFocus,
    onBlur,
  }

  switch (field.type) {
    case 'plugin':
      return (
        <PluginField
          field={field}
          value={value}
          invalid={invalid}
          id={id}
          describedBy={describedBy}
          onChange={onChange}
          onFocus={onFocus}
          onBlur={onBlur}
        />
      )

    case 'textarea':
      return (
        <Textarea
          {...common}
          value={value}
          placeholder={field.placeholder}
          rows={4}
          onChange={(event) => onChange(event.target.value)}
        />
      )

    case 'rich':
      return (
        <RichEditor
          id={id}
          label={field.label}
          value={value}
          toolbar={field.toolbar}
          readOnly={field.readOnly}
          invalid={invalid}
          describedBy={describedBy}
          link={link}
          onChange={onChange}
          onFocus={onFocus}
          onBlur={onBlur}
        />
      )

    case 'checkbox': {
      const selected = choices(value)
      return (
        <div
          role="group"
          aria-labelledby={id}
          className="flex flex-col gap-2"
          onFocus={onFocus}
          onBlur={onBlur}
        >
          {field.options.map((option) => (
            <label key={option} className="flex items-center gap-2 text-sm">
              <Checkbox
                aria-label={option}
                checked={selected.includes(option)}
                disabled={field.readOnly}
                onCheckedChange={(checked) =>
                  onChange(
                    joinChoices(
                      checked
                        ? [...selected, option]
                        : selected.filter((choice) => choice !== option),
                      field.options,
                    ),
                  )
                }
              />
              {option}
            </label>
          ))}
        </div>
      )
    }

    case 'radio':
      return (
        <RadioGroup
          className="gap-2"
          aria-labelledby={id}
          value={value}
          disabled={field.readOnly}
          onValueChange={onChange}
          onFocus={onFocus}
          onBlur={onBlur}
        >
          {field.options.map((option) => (
            <label key={option} className="flex items-center gap-2 text-sm">
              <RadioGroupItem value={option} aria-label={option} />
              {option}
            </label>
          ))}
        </RadioGroup>
      )

    case 'date': {
      const format = field.format ?? DEFAULT_DATE_FORMAT
      const iso = toIsoDate(value, format)
      // a value the date input cannot show stays editable as text
      if (dateEditable(format) && (value === '' || iso !== '')) {
        return (
          <WithIcon type="date">
            <Input
              {...common}
              type="date"
              value={iso}
              onChange={(event) =>
                onChange(fromIsoDate(event.target.value, format))
              }
            />
          </WithIcon>
        )
      }
      return (
        <WithIcon type="date">
          <Input
            {...common}
            value={value}
            placeholder={field.placeholder || format}
            onChange={(event) => onChange(event.target.value)}
          />
        </WithIcon>
      )
    }

    case 'image':
    case 'file':
      return (
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            <WithIcon type={field.type}>
              <Input
                {...common}
                value={value}
                placeholder={field.placeholder}
                onChange={(event) => onChange(event.target.value)}
              />
            </WithIcon>
          </div>
          {!field.readOnly && (
            <UploadButton field={field} link={link} onUploaded={onChange} />
          )}
        </div>
      )

    case 'link':
      return (
        <WithIcon type={field.type}>
          <Input
            {...common}
            value={value}
            placeholder={field.placeholder}
            onChange={(event) => onChange(event.target.value)}
          />
        </WithIcon>
      )

    default:
      return (
        <Input
          {...common}
          value={value}
          placeholder={field.placeholder}
          onChange={(event) => onChange(event.target.value)}
        />
      )
  }
}

function WithIcon({
  type,
  children,
}: {
  type: keyof typeof ICONS
  children: React.ReactNode
}) {
  const Icon = ICONS[type]
  return (
    <div className="relative">
      <Icon
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <div className="[&_input]:pl-8">{children}</div>
    </div>
  )
}

// Uploads a file for an image or file field, and puts its path in the field
function UploadButton({
  field,
  link,
  onUploaded,
}: {
  field: Field
  link: string
  onUploaded: (path: string) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const send = async (file: File) => {
    setError(null)
    setProgress(0)
    try {
      const result = await upload(file, {
        link,
        sizes: field.type === 'image' ? field.thumbs : [],
        keepName: field.keepName,
        onProgress: setProgress,
      })
      onUploaded(result.filePath)
    } catch (failure) {
      setError((failure as Error).message)
    } finally {
      setProgress(null)
      if (input.current) input.current.value = ''
    }
  }

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <input
        ref={input}
        type="file"
        hidden
        accept={field.type === 'image' ? 'image/*' : undefined}
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) void send(file)
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        disabled={progress != null}
        aria-label={`Upload ${field.type === 'image' ? 'an image' : 'a file'} for ${field.label}`}
        title="Upload"
        onClick={() => input.current?.click()}
      >
        {progress != null ? (
          <LoaderCircle className="animate-spin" />
        ) : (
          <Upload />
        )}
      </Button>
      {progress != null && (
        <span className="text-xs text-muted-foreground tabular-nums">
          {progress}%
        </span>
      )}
      {error && (
        <span
          role="alert"
          className="max-w-40 text-right text-xs text-destructive"
        >
          {error}
        </span>
      )}
    </div>
  )
}

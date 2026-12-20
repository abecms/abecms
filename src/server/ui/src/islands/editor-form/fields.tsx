import {useId} from 'react'
import {CalendarDays, FileText, ImageIcon, Link2} from 'lucide-react'

import {Checkbox} from '@/components/ui/checkbox'
import {Input} from '@/components/ui/input'
import {Label} from '@/components/ui/label'
import {RadioGroup, RadioGroupItem} from '@/components/ui/radio-group'
import {Textarea} from '@/components/ui/textarea'
import {cn} from '@/lib/utils'
import type {Field} from './types'
import {
  DEFAULT_DATE_FORMAT,
  choices,
  dateEditable,
  fromIsoDate,
  joinChoices,
  toIsoDate,
} from './values'

export type FieldProps = {
  field: Field
  value: string
  invalid: boolean
  onChange: (value: string) => void
  onFocus: () => void
  onBlur: () => void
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
  const over = field.maxLength != null && value.length > field.maxLength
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
        {field.maxLength != null && (
          <span
            className={cn(
              'text-xs tabular-nums',
              over ? 'text-destructive' : 'text-muted-foreground',
            )}
          >
            {value.length}/{field.maxLength}
          </span>
        )}
      </div>
      <Control
        {...props}
        id={id}
        describedBy={field.hint ? hintId : undefined}
      />
      {field.type === 'image' && value && <Thumbnail src={value} />}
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

type ControlProps = FieldProps & {id: string; describedBy?: string}

function Control({
  field,
  value,
  invalid,
  onChange,
  onFocus,
  onBlur,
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
    case 'textarea':
    case 'rich':
      return (
        <Textarea
          {...common}
          value={value}
          placeholder={field.placeholder}
          rows={field.type === 'rich' ? 8 : 4}
          className={cn(field.type === 'rich' && 'font-mono text-xs')}
          onChange={(event) => onChange(event.target.value)}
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

    case 'link':
    case 'image':
    case 'file':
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

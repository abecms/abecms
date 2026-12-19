const day = new Intl.DateTimeFormat(undefined, {dateStyle: 'medium'})
const full = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})

function parse(value: unknown): Date | null {
  if (value == null || value === '') return null
  const date = new Date(value as string)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDay(value: unknown): string {
  const date = parse(value)
  return date ? day.format(date) : ''
}

export function formatDateTime(value: unknown): string {
  const date = parse(value)
  return date ? full.format(date) : ''
}

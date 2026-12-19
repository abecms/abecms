// The server joins its validation errors with <br />: show them as text
export function plainMessage(message: string): string {
  return message
    .split(/<br\s*\/?>/i)
    .map((line) => line.trim())
    .filter(Boolean)
    .join(' ')
}

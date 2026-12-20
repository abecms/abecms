// The notes of the example, kept in memory: they are gone when the server
// restarts. A real plugin would keep them in the site (abe.config.root).
const notes = []

export function list() {
  return notes.slice()
}

export function add(text, author) {
  const note = {
    id: notes.length + 1,
    text,
    author,
    date: new Date().toISOString(),
  }
  notes.push(note)
  return note
}

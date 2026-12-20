// POST /abe/plugin/hello/notes {text}: adds a note, answers the list
import {add, list} from '../../lib/notes.js'

export default function route(req, res) {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : ''
  if (text === '' || text.length > 500) {
    res.status(400).json({message: 'A note has 1 to 500 characters.'})
    return
  }
  add(text, res.user?.name ?? 'someone')
  res.json({notes: list()})
}

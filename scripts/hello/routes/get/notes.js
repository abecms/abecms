// GET /abe/plugin/hello/notes: a back office page, drawn by public/notes.js
import {list} from '../../lib/notes.js'

export default function route(req, res) {
  res.adminPage({
    title: 'Notes',
    module: 'notes.js',
    styles: ['notes.css'],
    props: {notes: list()},
  })
}

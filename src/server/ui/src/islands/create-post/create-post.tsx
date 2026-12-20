import {PathSection} from '@/islands/editor-form/path-section'
import type {PathSection as Path} from '@/islands/editor-form/types'

// The manager's "new content" form: a template, folders and the fields of
// the post's name (the template's tags with tab="slug"), then the post is
// created and opened in the editor
export function CreatePost({path}: {path: Path}) {
  return <PathSection section={path} post={() => ({})} dirty={() => false} />
}

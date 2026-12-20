// The editor form as the server describes it (src/cli/cms/editor/schema.js)

export type FieldType =
  | 'text'
  | 'textarea'
  | 'rich'
  | 'link'
  | 'image'
  | 'file'
  | 'date'
  | 'checkbox'
  | 'radio'

export type Field = {
  // the field's path in the post, as "title" or "meta.description"
  key: string
  type: FieldType
  label: string
  required: boolean
  placeholder: string
  hint: string | null
  maxLength: number | null
  // the preview is rendered again by the server when the field changes
  reload: boolean
  // false: the field is not shown in the page, so the preview has no node
  visible: boolean
  // date format, as DD/MM/YYYY
  format: string | null
  // choices of a checkbox or radio field
  options: string[]
  thumbs: string[]
  toolbar: string | null
  readOnly: boolean
  value: unknown
}

export type Unsupported = {
  key: string
  label: string
  reason: 'source'
}

export type Section =
  | {
      kind: 'fields'
      title: string | null
      fields: Field[]
      unsupported?: Unsupported[]
    }
  | {
      kind: 'unsupported'
      title: string
      reason: 'list' | 'slug'
      keys: string[]
    }

export type Tab = {name: string; sections: Section[]}

export type Schema = {tabs: Tab[]; readOnly: boolean}

// A step of the workflow the user may take: save, submit to the next
// status, reject, edit a published post
export type Workflow = {status: string; url: string}

export type EditorFormProps = {
  schema: Schema
  // the post's URL on the site, as /articles/my-post.html
  link: string
  status: string
  workflows: Workflow[]
}

export type Post = Record<string, unknown>

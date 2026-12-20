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
  | 'source'
  // a type a plugin adds (docs/plugins.md)
  | 'plugin'

// An entry of a source (a string or an object) and its label
export type Choice = {value: unknown; label: string}

export type Source = {
  // select: one value; multiple: several values from the list;
  // autocomplete: values searched by typing
  mode: 'select' | 'multiple' | 'autocomplete'
  choices: Choice[]
  // URL searched by an autocomplete, the typed text appended
  remote: string | null
  // how an entry is labelled: "{{name}} ({{city}})" or a key, as "name"
  display: string | null
  // the prefilled values can be asked again from the source
  refresh: {sourceString: string; prefillQuantity: string | null} | null
}

export type Field = {
  // the field's path in the post, as "title" or "meta.description"; in a
  // list, the path in an item, as "label"
  key: string
  type: FieldType
  label: string
  required: boolean
  placeholder: string
  hint: string | null
  // characters of a text, or values picked from a source
  maxLength: number | null
  // the preview is rendered again by the server when the field changes
  reload: boolean
  // false: the field is not shown in the page, so the preview has no node
  visible: boolean
  // date format, as DD/MM/YYYY
  format: string | null
  // choices of a checkbox or radio field
  options: string[]
  // thumbnail sizes made when an image is uploaded, as 300x200
  thumbs: string[]
  // an uploaded file keeps its name
  keepName: boolean
  toolbar: string | null
  readOnly: boolean
  // a string, or the picked entries of a source
  value: unknown
  source?: Source
  plugin?: PluginFieldType
}

// A field of a type a plugin adds: the module that edits it, and the tag's
// attributes as text
export type PluginFieldType = {
  type: string
  id: string
  module: string
  params: Record<string, string>
}

export type FieldsSection = {
  kind: 'fields'
  title: string | null
  fields: Field[]
}

export type ListSection = {
  kind: 'list'
  // the post's key of the list, as "links"
  name: string
  title: string
  // the fields of one item
  fields: Field[]
  // the values of each item, by field key
  items: Record<string, unknown>[]
}

export type Folder = {name: string; folders: Folder[]}

export type PathTemplate = {
  name: string
  // the pattern of a post's name, as "{{name}}" or "{{date}}-{{title}}"
  slug: string
  // the fields that fill it (the template's tags with tab="slug")
  fields: Field[]
}

// The post's place and template, changed by duplicating or moving the post
export type PathSection = {
  kind: 'path'
  title: string
  // none for a post to create
  link: string | null
  template: string | null
  // the posts' extension, with the dot
  extension: string
  // the folders of the post's link, from the top
  folders: string[]
  // the folders of the site
  tree: Folder[]
  templates: PathTemplate[]
  canCreate: boolean
  canDuplicate: boolean
  canUpdate: boolean
}

export type Section = FieldsSection | ListSection | PathSection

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

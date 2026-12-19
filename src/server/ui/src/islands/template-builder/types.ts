export type BuilderProps = {
  // partials with a .png preview, by path from the partials folder
  blocks: string[]
  // the templates that exist, by path from the templates folder, no extension
  templates: string[]
  layout: 'ok' | 'missing' | 'no-region'
}

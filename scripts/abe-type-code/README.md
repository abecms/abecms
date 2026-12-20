# abe-type-code

An example plugin that adds a `code` field type to the post editor, edited
with CodeMirror 6:

```handlebars
{{abe type="code" key="snippet" mode="css" desc="Custom CSS"}}
```

`mode` is `html` (default), `css` or `javascript`. The field's value is the
code as text.

`src/code-field.js` is bundled into `public/code-field.js` by
`npm run build:examples` (run by `npm run build:front`). See
[docs/plugins.md](../../docs/plugins.md).

# Back office UI: shadcn/ui islands

The back office is being moved off CoreUI, Bootstrap 3 and jQuery, one screen
at a time. The new screens are written in React with
[shadcn/ui](https://ui.shadcn.com) components and Tailwind CSS v4, and mounted
as *islands*: the page is still rendered by Express and Handlebars, and a React
component takes over one element of it.

Migrated so far: the post list of the manager (`/abe/editor`) and the members
(`/abe/users/list`), which both used DataTables, the structure editor
(`/abe/structure`), which used fancytree, and the template builder
(`/abe/build-template`), which used jQuery UI, and the post editor: its
header (`editor-header`) and its form (`editor-form`).

### The post editor's form

The editor's form is the `editor-form` island. It replaced the classic form,
which the server printed as HTML with the `printBlock` and `printInput`
helpers and which jQuery modules ran. The server describes the form as data
(`src/cli/cms/editor/schema.js`, from `Form.orderBlock()`): tabs, sections
(a block, a group, a single field or a list) and fields with their type,
options and value.

The island edits text, textarea, link, date, checkbox, radio and rich text;
image and file paths, with an upload that makes the
field's thumbnails (`/abe/upload/?sizes=300x200`); fields with a `source`, as
a select (`max-length="1"`), a multiple pick, or an autocomplete over the
source's entries or a URL; and `{{#each}}` lists, whose items can be added,
moved and removed. It writes each change in the preview, renders the preview again on the server when the preview has no place
for a change (`reload` fields, sources, new list items), checks the required
fields and saves with the workflow buttons.

The path tab picks the post's template and folders and fills the fields of
its name (the template's tags with `tab="slug"`). It shows the URL these
make, from the template's slug pattern, and
duplicates the post there or moves it (`/abe/operations/duplicate|update`).
Both start from the saved post, so the tab asks to save other changes
first.

The manager's "new content" form (`create-post`) is the same section with
no post yet: it picks a template, folders and the name's fields, creates
the post (`/abe/operations/create`) and opens it in the editor.

Plugins add HTML with the `engine-more` and `toolbar-more` partials, which
the island shows below the form and next to the workflow buttons; their
scripts run once. They change the form with the
`afterEditorSchema(schema, json, user)` hook, which gets its description
before the island does. The `afterEditorInput` hook, which changed the
HTML of a classic field, is gone with `printInput`.

Rich text is edited with Tiptap (`rich-editor.tsx`). The field's `toolbar`
attribute picks the tools by the classic editor's names (`bold,italic,
insertLink,...`; `*` or none for all); `smiley` has no tool any more. The
editor writes `<strong>`, `<i>` and `<strike>`, as the classic one did, so
that the `htmlWhiteList` a site keeps on save has them. A text with markup
the editor does not keep (a `<div>`, a class, a video) opens as HTML, with a
warning, rather than lose it on the first change.

## Layout

```
src/server/ui/
  vite.config.js         builds every folder of src/islands
  components.json        shadcn CLI configuration
  tsconfig.json          type checking (npm run typecheck)
  src/
    styles.css           Tailwind, the theme and the scoped reset
    components/ui/       shadcn components, owned by this repository
    lib/                 api (fetch + CSRF), mount, formatting, helpers
    islands/<name>/
      main.tsx           entry: mount('<name>', Component)
```

The build writes `src/server/public/abecms/ui/<name>.js` for each island,
`ui.css` for the styles they all share (`src/styles.css`, which the islands do
not import) and `chunks/` for the code they share (React, Radix...). The
folder is ignored by git and built by `npm run build:front` and by
`postinstall`.

## Adding an island

1. Create `src/server/ui/src/islands/<name>/main.tsx`:

   ```tsx
   import {mount} from '@/lib/mount'
   import {MyScreen} from './my-screen'

   mount('<name>', MyScreen)
   ```

2. In the Handlebars view, load the island and give it an element. The props
   are JSON, printed by the `{{json}}` helper, which escapes them for the
   attribute:

   ```hbs
   {{#content "head" mode="append"}}
     <link rel="stylesheet" href="/abecms/ui/ui.css">
     <script nonce="{{cspNonce}}" type="module" src="/abecms/ui/<name>.js"></script>
   {{/content}}

   <div data-abe-island="<name>" data-props='{"items":{{json items}} }'></div>
   ```

   Leave a space before the closing `}` of the JSON: `}}}` would close a
   triple-stash expression.

3. `npm run build:ui` (or `npm run watch` while working).

Requests go through `lib/api.ts`: `api()` for reads and `operation()` for the
back office operations, which add the CSRF token and turn `{success: 0}` into
an error. Show the outcome with `toast()` from `sonner`.

## Adding a shadcn component

From `src/server/ui`:

```bash
npx shadcn@latest add <component>
```

Then check the new file:

- the CLI may import `cn` from `"cn"`: it must be `@/lib/utils`;
- popups (dialog, menu, popover, tooltip, select...) use `z-[1100]` instead of
  `z-50`, so that they cover CoreUI's fixed header and sidebar;
- the CLI may add dependencies to a `package.json` in `src/server/ui`: delete
  it and add the packages to the root `package.json` (devDependencies);
- `sonner.tsx` does not use `next-themes`.

## Living next to CoreUI

Tailwind's global reset (preflight) would restyle the CoreUI pages, so
`styles.css` applies it only inside an island (`[data-abe-ui]`) and inside the
popups Radix renders at the end of `<body>` (`[data-slot]`).

CoreUI ships utility classes marked `!important` with the same names as
Tailwind's (`p-3`, `border`, `rounded`...). Tailwind's utilities are therefore
generated `!important` too: in a cascade layer, they win over CoreUI's. Use
Tailwind classes only inside islands, and no Bootstrap classes.

CoreUI also styles some elements directly with unlayered rules: links,
heading and paragraph margins, list padding, and the text of any element
whose first class starts with `bg-`, which it turns white. `styles.css`
resets those inside islands, `!important` and with no specificity, so that a
Tailwind class on the element still wins. When an element in an island looks
wrong only on the back office, look for such a rule first.

When the last CoreUI screen is migrated, `styles.css` can import `tailwindcss`
whole and drop the scoped reset, the `important` flag and the `z-[1100]`.

## Security

Islands run under the back office Content Security Policy: their scripts are
served from `'self'` with the page nonce, and nothing is evaluated at run
time. Render data as text (JSX does it); never use
`dangerouslySetInnerHTML` with data from the server.

# Back office UI: shadcn/ui islands

The back office no longer uses CoreUI, Bootstrap or jQuery. Its pages are
rendered by Express and Handlebars and styled with Tailwind CSS v4; the
screens that need more than a form are written in React with
[shadcn/ui](https://ui.shadcn.com) components and mounted as *islands*: a
React component takes over one element of the page.

The islands: the post list of the manager (`/abe/editor`) and its "new
content" form, the members (`/abe/users/list`), the structure editor
(`/abe/structure`), the template builder (`/abe/build-template`), and the
post editor: its header (`editor-header`) and its form (`editor-form`).

The other pages are Handlebars with Tailwind classes and a little plain
script (`src/server/public/abecms/scripts`): the frame (menu and account
menu, `modules/Shell.js`), the roles (`/abe/list-url`), the workflow, the
hooks, the profile, the login pages, and the references (`/abe/reference`)
and themes (`/abe/themes`), which the menu does not show.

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
HTML of a classic field, is gone with `printInput`: a plugin adds a type
of field instead ([plugins.md](plugins.md#field-types)).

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
    styles.css           Tailwind, the theme and the abe-* classes
    components/ui/       shadcn components, owned by this repository
    lib/                 api (fetch + CSRF), mount, formatting, helpers
    islands/<name>/
      main.tsx           entry: mount('<name>', Component)
```

The build writes `src/server/public/abecms/ui/<name>.js` for each island,
`ui.css` for the styles of every page (`src/styles.css`, which the islands do
not import; `partials/head.html` loads it) and `chunks/` for the code the
islands share (React, Radix...). The folder is ignored by git and built by
`npm run build:front` and by `postinstall`.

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
  `z-50`, so that they cover the editor's preview and the menu opened over
  the page;
- the CLI may add dependencies to a `package.json` in `src/server/ui`: delete
  it and add the packages to the root `package.json` (devDependencies);
- `sonner.tsx` does not use `next-themes`.

## Pages without an island

`ui.css` holds every Tailwind class used in `src/server/views` (Tailwind
reads them there, see `@source` in `styles.css`). Plugins' partials are not
read: a class they use alone may be missing. They can use the `abe-*`
classes of `styles.css`, which draw the islands' components in plain HTML:
`abe-card`, `abe-label`, `abe-input`, `abe-checkbox`, `abe-button`,
`abe-button-outline` and `abe-button-destructive`.

Icons are lucide's, as in the islands: `{{icon "users"}}` prints one as an
inline SVG (`src/server/helpers/icons.js` lists the few the pages use;
`class="size-5"` changes its classes).

The menu's entries are `<li><a>` in `partials/main-menu.html`;
`aria-current="page"` (or the class `active`) marks the open page. Plugins
declare theirs in their `abe.json`, and draw their pages with
`res.adminPage()`: see [plugins.md](plugins.md).

Before logging in, `/abecms` serves only `ui/ui.css` and `image/brand/`
(`User.utils.isPublicAbeRoute`): the login pages run no script.

## Security

Islands run under the back office Content Security Policy: their scripts are
served from `'self'` with the page nonce, and nothing is evaluated at run
time. Render data as text (JSX does it); never use
`dangerouslySetInnerHTML` with data from the server.

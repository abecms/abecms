# Plugins

A plugin is a folder that AbeCMS loads at start. It can react to the CMS's
hooks, answer its own routes, run processes, bring templates and partials,
and add pages and menu entries to the back office.

Two places are read:

- `node_modules/<name>` for each name of `plugins` in the site's `abe.json`
  (installed with `abe install <name>`);
- every folder of the site's `scripts/`.

The plugin's id is its folder's name.

## What a plugin holds

```
my-plugin/
  abe.json              what it adds to the back office (menu)
  hooks/hooks.js        hooks: export default {beforeSave(json, abe) {...}}
  routes/get/<name>.js  GET  /abe/plugin/<id>/<name>
  routes/post/<name>.js POST /abe/plugin/<id>/<name>
  public/               files served at /abecms/plugins/<id>/
  process/<name>.js     processes run by abe.abeExtend.process
  partials/             Handlebars partials of the site
  templates/            templates of the site
  custom/               partials that replace the back office's own
```

Files are ES modules when the nearest `package.json` says
`"type": "module"`, CommonJS otherwise; both load.

## Hooks

`hooks/hooks.js` exports an object of functions named after the hooks
(`src/hooks/hooks.js` lists them). Each gets the hook's value and returns it,
changed or not; `abe` (the CMS's API) is the last argument.

```js
export default {
  beforeSave(json, abe) {
    json.savedBy = 'my-plugin'
    return json
  },
}
```

## Routes

`routes/get/<name>.js` and `routes/post/<name>.js` answer
`/abe/plugin/<id>/<name>` and the paths below it. The module's default export
is the handler, called as `(req, res, next, abe)`; it may also export a
`middleware` run before it. `res.user` is the logged-in user.

The routes are behind the login: a role opens them when one of its patterns
in `users.routes` matches (the admin's `/abe.*` matches them all). Requests
other than GET must carry the CSRF token, which `abe.api()` does (below).

## Menu entries

The plugin's `abe.json` declares them:

```json
{
  "menu": [
    {
      "label": "Notes",
      "icon": "message-square",
      "href": "/abe/plugin/hello/notes",
      "section": "Example"
    }
  ]
}
```

- `href` must be a back office address (`/abe/...`). The entry shows only to
  the roles that may open it, and is marked current on its page and below.
- `icon` is a lucide icon among those of `src/server/helpers/icons.js`
  (`plug` when missing or unknown).
- `section` is the menu's title above the entry (`Plugins` by default);
  entries of the same section are grouped, in the plugins' order.

The older `menu-addons.html` partial (in the plugin's `custom/` or
`partials/`, or the site's custom folder) still works but is deprecated:
the server warns about it at start, and the next major version removes it.
See [Migrating an older plugin](#migrating-an-older-plugin).

## Pages

A route draws a back office page, with the menu, the header and the styles,
with `res.adminPage(options)`:

```js
// routes/get/notes.js
export default function route(req, res) {
  res.adminPage({
    title: 'Notes',
    module: 'notes.js', // public/notes.js
    styles: ['notes.css'], // public/notes.css
    props: {notes: []},
  })
}
```

| Option | |
|---|---|
| `title` | the page's heading |
| `html` | markup put in the page as it is: the plugin's own, never a value from a user unescaped |
| `module` | a JS module of `public/` that draws the page |
| `props` | JSON data given to the module |
| `styles` | CSS files of `public/` |
| `full` | `true`: the page takes the whole width, with no margin |

`module` and `styles` are paths in the plugin's `public/` folder; `..`,
absolute paths and addresses are refused.

### The page module

The back office imports the module and calls its `mount(element, abe)`
(or its default export):

```js
// public/notes.js
export function mount(element, abe) {
  const list = document.createElement('ul')
  for (const note of abe.props.notes) {
    const item = document.createElement('li')
    item.textContent = note.text
    list.append(item)
  }
  element.append(list)
}
```

`abe` holds:

| | |
|---|---|
| `props` | the route's `props` |
| `plugin` | `{id, base}`: `base` is the address of `public/` |
| `user` | `{name, username, role: {workflow, name}}` |
| `api(url, {method, body, headers, signal})` | `fetch` for the back office: same origin, CSRF token, an object `body` sent as JSON (`FormData` and `URLSearchParams` as they are). It answers the parsed JSON (or the text), and throws an `Error` with the server's `message` and a `status` when the answer is not OK |
| `toast.success(text)`, `toast.error(text)`, `toast.info(text)` | the back office's messages |
| `csrfToken()` | the token, for a request made otherwise |

`abe` has no React in it: write the page with the DOM, or with any library
bundled into `public/`. A plugin does not depend on the version of React
the back office uses.

### Styles

The page loads the back office's `ui.css`. Tailwind builds it from the
back office's own views, so a Tailwind class a plugin uses alone may be
missing; the `abe-*` classes are there for plugins: `abe-card`, `abe-label`,
`abe-input`, `abe-checkbox`, `abe-button`, `abe-button-outline` and
`abe-button-destructive`. Anything else goes in the plugin's CSS.

### Security

The back office's Content Security Policy applies:

- scripts come from the server, so a plugin ships its libraries in `public/`
  rather than loading them from a CDN (or adds the CDN to `csp.scriptSrc` in
  the site's `abe.json`);
- no inline script or `eval`;
- a page shows data with `textContent` or attributes, not by building HTML
  from strings.

`public/` is behind the login like the rest of `/abecms`: put nothing in it
that a logged-in user may not read.

## Field types

A plugin can add a type of field to the post editor. Its `abe.json` maps
the type to a module of `public/`:

```json
{"fields": {"code": "code-field.js"}}
```

A tag of that type, `{{abe type="code" key="snippet" mode="css"}}`, is then
edited by the module. The name is lowercase letters, digits and dashes, and
cannot be a core type (`text`, `rich`, `image`...); when two plugins declare
a type, the first one keeps it. The field's value is text: it is saved,
checked when `required`, and shown in the preview as a text field's.

The editor imports the module and calls its `mount(element, context)` (or
its default export) once per field:

| `context` | |
|---|---|
| `value` | the field's value |
| `id`, `describedBy` | for the plugin's input: the field's label points at `id` |
| `field` | `{key, label, required, readOnly, placeholder, params}`: `params` holds the tag's attributes as text (`mode: 'css'`) |
| `onChange(text)` | to call with the new value |
| `onFocus()`, `onBlur()` | to call when the input gets or loses the focus: the preview shows the field's place |
| `abe` | `api()`, `toast` and `plugin`, as for a page (`user` is `null`) |

`mount` returns `{update(value), destroy()}`, both optional, or a function
called as `destroy`. `update` gets the value when the form changes it
(a list's items moved); `destroy` runs when the field leaves the form.

```js
export function mount(element, {value, id, field, onChange}) {
  const input = document.createElement('input')
  input.id = id
  input.className = 'abe-input'
  input.value = value
  input.readOnly = field.readOnly
  input.addEventListener('input', () => onChange(input.value))
  element.append(input)
  return {
    update(next) {
      input.value = next
    },
  }
}
```

`scripts/abe-type-code` adds a `code` type edited with CodeMirror, bundled
into its `public/` folder.

The `afterEditorInput` hook, which changed a field's HTML in the older form,
is gone with that form.

## Migrating an older plugin

Hooks, routes, processes, templates and partials work as before. The back
office's screens changed: jQuery, CoreUI, Bootstrap and the icon fonts are
gone, and so is the browser API older plugins used.

| Before | Now |
|---|---|
| `custom/menu-addons.html` | `menu` in `abe.json` |
| A route that sends a whole HTML page, styled by CoreUI | `res.adminPage({title, module, props})` |
| Scripts and styles from a CDN | files of `public/`, at `/abecms/plugins/<id>/` |
| `afterEditorInput`, which rewrote a field's HTML | `fields` in `abe.json` and a `mount` module |
| jQuery, `$.ajax` | `abe.api()` |
| `alert()` | `abe.toast` |
| Bootstrap or CoreUI classes, `<i class="fa ...">` | the `abe-*` classes, the menu's `icon` |

The browser globals that the back office's scripts set are gone too:

- `window.abe` (`json`, `manager`, `editorReload`) and `window.formJson`;
  `abe.json.save()` posted to a route that no longer existed;
- `window.CONFIG`, `window.json`, `window.slugs` and `window.Locales`, with
  the `data-config`, `data-slugs` and `data-Locales` attributes of the page's
  `<html>`;
- the `abeReady` event.

A page module or a field module gets what it needs in `abe` and in its
`props` or `context`: a route passes the data its page shows through
`props`.

The `engine-more` and `toolbar-more` partials still add HTML to the post
editor (below the form and next to the workflow buttons); their scripts run
once, under the back office's Content Security Policy.

## The examples

Two plugins of this repository use the above:

- `scripts/hello`: a menu entry, a page drawn by a module, a POST route and
  its own CSS;
- `scripts/abe-type-code`: a field type, with a library (CodeMirror) bundled
  into `public/` by `npm run build:examples`.

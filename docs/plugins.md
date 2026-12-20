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

The older `custom/menu-addons.html` partial still works: free HTML put at
the end of the menu, `<li><a>` entries styled like the others. It will be
removed: move its entries to `abe.json`.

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

## The example

`scripts/hello` in this repository is a small plugin that uses all of the
above: a menu entry, a page drawn by a module, a POST route and its own CSS.

# AbeCMS version 6.x

Version 6 modernises AbeCMS from the runtime to the back office. It runs on
Node 22 as native ES modules, asks for a login by default, prepares templates
from the Handlebars AST, and replaces the old back office (CoreUI, Bootstrap,
jQuery) with React islands built on shadcn/ui and Tailwind.

Most sites upgrade without touching their templates. Plugins that drew their
own back office screens, and scripts that called the HTTP API, need changes.
This page lists everything that breaks since 5.10.2, the last 5.x release.

## Upgrading in short

1. Use Node **22.13 or later**.
2. Decide how the back office logs in: the login is now on by default (see
   [Users and security](#users-and-security)).
3. Start the site once and read the log: it prints the first admin's password
   if there is no user yet, imports `users.json` into SQLite, and warns about
   every `menu-addons.html` it finds.
4. Open a few posts in the editor and publish one: a template Handlebars cannot
   parse now fails to publish (see [Templates](#templates)).
5. If you wrote plugins, read [Plugins](#plugins) and the
   [plugin migration guide](./docs/plugins.md#migrating-an-older-plugin).

## Runtime

- **Node 22.13 or later** is required (`engines.node`). It is the first 22.x
  with `node:sqlite` unflagged; Node 22 prints an `ExperimentalWarning` for it,
  which goes away on Node 24.
- **Native ES modules, no Babel.** `package.json` declares `"type": "module"`
  and nothing is built into `dist/` any more:
  - the `abe` command is `src/index.js`; anything that ran `dist/index.js` or
    `dist/server/index.js` must use `src/`;
  - code that `require`d AbeCMS modules needs `import`, or Node's
    `require(esm)`.
- Hooks, plugin routes and processes, and custom mail transports a site
  provides are still loaded with `createRequire`: CommonJS plugins keep
  working.
- Image processing uses **sharp** instead of jimp. It ships native binaries:
  install AbeCMS on the platform it runs on (or rebuild it in your Docker
  image).

## Users and security

- **The back office requires a login by default** (`users.enable` is `true`).
  A site that never set it asks for a login after the upgrade. Either:
  - log in with an existing account;
  - on a site with no user yet, read the first admin's random password, printed
    once in the log at the first start;
  - or keep the old behaviour with `"users": {"enable": false}` in `abe.json`
    (the server then prints a warning at every start).
- **Users are stored in SQLite.** At the first start, `users.json` is imported
  and renamed once the import succeeds. If the import fails (malformed JSON,
  duplicate usernames), the server stops with the error. Sessions, limits and
  caches are shared between instances through SQLite too, which needs a local
  file system: several hosts sharing an NFS volume are not supported (see
  [AbeCMS instances](./docs/abe-instances.md)).
- **Secrets.** Sessions signed with the old default secret stop working, so
  users log in again once. Secrets now come from `ABE_SESSION_SECRET` and
  `ABE_JWT_SECRET`, then `sessionSecret` and `users.secret` in `abe.json`,
  otherwise from `.abe-secrets.json`, generated at the site root. Keep that
  file out of version control, and give every process serving a site the same
  secrets (see [AbeCMS users](./docs/abe-users.md)).
- **HTTP API clients:**
  - tokens are no longer accepted in `?token=` or in the request body;
  - `/abe/save-config`, `/abe/operations/delete`, `/abe/operations/unpublish`
    and `/abe/generate-posts?imNotSse=true` must be called with `POST`, not
    `GET`.
- **CSRF** protection uses the double-submit cookie pattern (`csrf-csrf`). Forms
  send the token as `_csrf` (body or query) or in an `X-CSRF-Token` header.
- **Content Security Policy.** On the `/abe` pages other than the editor, a
  `<script>` without `nonce="{{cspNonce}}"` is blocked. Add the nonce, add the
  source to `csp.scriptSrc`, or set `csp.enable: false`. Hosts of CDNs a
  plugin loads must be added to `config.csp`.
- **SVG uploads** are no longer allowed by default, since an SVG can carry
  scripts. A site that needs them adds `.svg` to `upload.extensions` and
  `image/svg+xml` to `upload.mimetypes`.

## Templates

- **The AST engine is the only template engine.** Templates are prepared from
  the Handlebars AST, in one pass, and the compiled template is cached. The
  `templateEngine` setting is gone.
- Published HTML is the same as in 5.x, except where the old pipeline was
  wrong: a `visible="false"` or slug tag no longer erases the visible tags on
  the same line.
- **A template Handlebars cannot parse now throws when published**, as it
  already did in the editor. For example, an unclosed `{{{{raw}}}}` block.
- The `handlebars-intl` package is replaced by built-in `formatDate`,
  `formatTime`, `formatNumber` and `formatRelative` helpers.
  `formatMessage`, `formatHTMLMessage` and the `{{#intl}}` block are gone.
- The `markdown` helper renders with `marked`.

## Back office

- The post list, members, structure editor, template builder, post editor and
  "new content" form are React islands; the other pages (login, roles,
  workflow, profile, references, themes) use Tailwind.
- **The post editor has a single form**, the React one, with Tiptap for rich
  text. There is no way back to the classic form: the `?ui` parameter and the
  `abe-ui` cookie are gone.
- jQuery, CoreUI, Bootstrap, moment, the icon fonts, `/abecms/vendors`,
  `/abecms/fonts` and the SCSS build are gone. Icons are lucide's, printed by
  the `{{icon "name"}}` helper.
- The layout's `breadcrumbs` and `footer` blocks are gone, and so are the
  `create`, `create-form-template`, `create-form-tplname` and `toolbar`
  partials: a site that overrode them loses that override.

## Plugins

The [plugin migration guide](./docs/plugins.md#migrating-an-older-plugin) shows
what replaces each old practice. In short:

- **Menu:** `custom/menu-addons.html` is no longer read; declare entries in the
  `menu` of the plugin's `abe.json`. The server warns at start about each file
  it finds.
- **Pages and fields:** a plugin draws its pages with
  `res.adminPage({title, module, props})` and adds field types with `fields` in
  `abe.json` and a `mount(element, abe)` module.
- **Removed hook:** `afterEditorInput` is never called; use
  `afterEditorSchema`.
- **Removed browser API:** `window.abe` (`json`, `manager`, `editorReload`,
  `save`, `inputs`, `files`, `blocks`, `autocomplete`), `window.formJson`,
  `window.CONFIG`, `window.json`, `window.slugs`, `window.Locales`, the
  `data-config`, `data-slugs` and `data-Locales` attributes of `<html>`, and
  the `abeReady` event. Use `abe.api()`, `abe.toast`, `props` and `context`.
- **Removed server API:**
  - the `printInput`, `printBlock` and `folders` Handlebars helpers and abe API
    exports;
  - `cmsTemplates.prepare.*` and the regex helpers (`getAbeTags`,
    `abePattern`, `abeAsTagPattern`, `abeAsAttributePattern`,
    `getTagAbeWithKey`, `isBlockAbe`, `isEachStatement`);
  - `abe.moment`.
- **Changed server API:** `Manager.instance.addProcess()` returns whether it
  took the lock, and `addThumbsToList()` invalidates the thumbnail list instead
  of appending to it.
- **Styles:** a plugin partial's Tailwind classes are generated only if
  `ui.css` already has them; use the `abe-*` classes (`abe-card`, `abe-input`,
  `abe-button`…) instead.

## Dependencies

- MongoDB driver 7, nodemailer 10, sharp 0.35, Express 4.21, helmet 8, passport 0.7.
- The SendGrid transport goes through SendGrid's SMTP relay; the `api_key`
  setting is still read.
- `bcrypt-nodejs` is replaced by `bcryptjs`, and `jwt-simple` tokens stay
  valid: existing passwords and logins keep working.

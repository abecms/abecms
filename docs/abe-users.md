# Users and back office security

The back office (`/abe/...`) requires a login. User management is on by
default (`users.enable: true`).

## First start

Users are stored in a SQLite database, `data/users/users.sqlite` by default
(`users.database` in `abe.json`, relative to the site root). A site that
still has a `data/users/users.json` is imported into it on first start; the
JSON file is then renamed `users.json.migrated`.

When the database has no user yet, AbeCMS creates an `admin`
account with a random password and prints it **once** in the server log:

```
[ abe ] first admin created: username "admin", password "…". Change it after your first login.
```

Log in at `/abe/users/login`, then change the password from your profile.
`abe init` asks for the first admin's username, email and password instead.

To choose the first admin yourself, set `users.default` in `abe.json`
(`username`, `name`, `email`, `password`, `role`).

## Secrets

Sessions and login tokens are signed with two secrets, read in this order:

1. the `ABE_SESSION_SECRET` and `ABE_JWT_SECRET` environment variables;
2. `sessionSecret` and `users.secret` in `abe.json`;
3. otherwise, random secrets generated on first start and kept in
   `.abe-secrets.json` at the site root (mode 0600).

Keep `.abe-secrets.json` out of version control. Every process serving the
same site must use the same secrets; set the environment variables when you
run more than one.

## Sessions

A login token lasts 7 days. Logging out revokes it at once, even if a copy
of it was kept. Changing a password, a role or the active status revokes
every token of that user (the user who changes their own password keeps
their current session).

## Roles

`users.roles` lists the roles, `users.routes` the back office routes each
role may open (regular expressions matched against the whole path), and
`users.manage` the roles allowed to manage users and save the site config.

## Turning the login off

Only for a local, single-user setup:

```json
{
  "users": {
    "enable": false
  }
}
```

The server then prints a warning at start: anyone who reaches it can edit
and publish the site.

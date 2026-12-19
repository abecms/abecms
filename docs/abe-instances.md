# Running several instances of a site

Several `abe serve` processes, or containers sharing the site folder, can serve
the same site behind a load balancer. They share what used to live in the
memory of a single process through one SQLite file,
`data/abe/state.sqlite` (setting `shared.database` in `abe.json`, relative to
the site root):

| State | Before | Now |
| --- | --- | --- |
| Sessions (CSRF identifier, flash messages) | memory of the process | `sessions` table |
| Login attempts (rate limit) | memory of the process | `rate_limits` table |
| Running process (`generate-posts`...) | memory of the process | `locks` table, one run per site |
| Activity log | `data/activity/activity.json` | `activities` table |
| Post list, structure, references, thumbnails | cache never refreshed from other processes | cache rebuilt when another instance changes it |

The caches stay in memory, rebuilt from the site files. Each has a version in
the shared file. An instance that changes a post, a reference or the
structure increases the version, and every instance compares the versions
(one SQLite read) before handling a request, rebuilding what changed.

## Limits

- SQLite in WAL mode needs a local file system: the instances run on one host,
  or share a volume that is not a network file system (NFS, SMB).
- The live activity stream (`/abe/rest/activity-stream`) pushes the events of
  the instance the browser is connected to; the log itself is shared.
- In development mode, the file watchers and the livereload server run in each
  instance: use one instance to develop.
- The users store (`data/users/users.sqlite`) has the same constraints, and is
  shared the same way.
- The file holds the sessions and is created readable by its owner only: keep
  it out of the published site and of version control.

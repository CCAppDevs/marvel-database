# marvel.db is the source of truth; marvel.sql is a full dump generated from it

Until now `marvel.db` was a build output, rebuilt from three layered scripts (`marvel.sql`, `marvel-additional-data.sql`, `marvel-imdb-data.sql`). The front-end website edits the data directly, so `marvel.db` becomes canonical. The API rewrites one deterministic full dump, `marvel.sql`, after every save: the schema, then one INSERT per row ordered by primary key. This keeps the data reviewable and diffable in git. The layered scripts and their Python exporter are retired to git history, because the exporter can only add rows on top of a fixed base and fails on deletes and new tables.

We rejected three alternatives:
- Writing every edit as a SQL migration file, which is heavy for a demo.
- Keeping the layered files and generating an "edits" layer on top.
- Letting a rebuild throw edits away, which loses work.

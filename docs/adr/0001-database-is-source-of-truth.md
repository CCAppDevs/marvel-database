# marvel.db is the source of truth; the SQL scripts are generated from it

Until now `marvel.db` was a build output, rebuilt from `marvel.sql`, `marvel-additional-data.sql` and `marvel-imdb-data.sql`. The front-end website edits the data directly, so `marvel.db` becomes canonical, and the SQL scripts are regenerated from it (extending `export_imdb_sql.py`) to keep the data reviewable and diffable in git. We rejected two alternatives: writing every edit as a SQL migration file, which is heavy for a demo, and letting a rebuild throw edits away, which loses work.

# Marvel Database

A catalogue of the Marvel Cinematic Universe, stored in `marvel.db` (SQLite) and browsed through an Angular site backed by a Node API.

| Folder | What it is |
|---|---|
| `web/` | Angular 22 app (standalone, zoneless, Angular Material) |
| `api/` | Fastify 5 API over `marvel.db` (better-sqlite3), run with `tsx` |
| `shared/` | `@marvel/shared`: TypeBox schemas and types used by both |
| `e2e/` | Playwright smoke tests |

## Running the site

Needs Node `^22.22.3`, `^24.15.0` or `>=26` (Angular 22's floor). Run everything from the repo root.

```sh
npm install                          # install all workspaces
npx playwright install chromium      # once, for the e2e tests

npm run dev     # API on http://127.0.0.1:3000 and the site on http://127.0.0.1:4200
npm test        # unit tests in every workspace (api: Vitest + fastify.inject, web: Vitest via ng test)
npm run e2e     # Playwright; starts the API and the site itself if they aren't already running
npm run build   # type-checks shared and api, builds web into web/dist/web
```

The Angular dev server proxies `/api` and `/images` to the API (`web/proxy.conf.json`), so the site and the API share one origin. The API opens `marvel.db` at the repo root regardless of the working directory.

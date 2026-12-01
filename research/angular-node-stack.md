# Research: Angular version, companion libraries, and Node API stack

Ticket: [#2](https://github.com/CCAppDevs/marvel-database/issues/2) (map [#1](https://github.com/CCAppDevs/marvel-database/issues/1)).
Researched 2026-12-01 against angular.dev, nodejs.org, fastify.dev, the npm registry and first-party GitHub repos.

## TL;DR: recommended stack

| Layer | Choice | Version (2026-12-01) |
|---|---|---|
| Runtime | **Node.js 24 LTS, upgrade from 24.13.0 to 24.23.0** (or 26.14.0 LTS) | 24.23.0 |
| Front end | Angular (CLI, `@angular/build:application`) | 22.3.0 |
| TypeScript | **6.0.x, not 7** (Angular 22 pins `>=6.0 <6.1`) | 6.0.3 |
| UI components | Angular Material + CDK | 22.3.0 |
| Forms | Signal Forms (`@angular/forms/signals`) | ships with 22.3.0 |
| Data fetching | `httpResource` for reads, `HttpClient` for writes | ships with 22.3.0 |
| Routing | `@angular/router` (standalone, `provideRouter`) | 22.3.0 |
| Picker | `mat-autocomplete`, filtered client-side, top-N rendered | 22.3.0 |
| Front-end tests | Vitest (CLI default) | 5.1.2 |
| Smoke / E2E tests | Playwright Test | 1.65.2 |
| HTTP framework | Fastify | 5.12.8 |
| Validation | TypeBox + `@fastify/type-provider-typebox` | typebox 1.4.7, provider 6.3.0 |
| SQLite driver | `better-sqlite3` (alternative: `node:sqlite`) | 13.2.0 |
| API dev runner | `tsx` | 4.23.15 |
| Type sharing | npm workspaces: `web/`, `api/`, `shared/` | npm 11.6.2 (installed) |

## Blocker: the installed Node is too old for Angular 22

`node --version` on this machine gives **v24.13.0**. Every Angular 22 package declares
`"engines": { "node": "^22.22.3 || ^24.15.0 || >=26.0.0" }` (npm registry metadata for
`@angular/core@22.3.0`, `@angular/cli@22.3.0` and `@angular/build@22.3.0`). angular.dev's
version table gives the same range for Angular 22.x
([angular.dev/reference/versions](https://angular.dev/reference/versions)).

**Action:** install Node **24.23.0** (latest 24.x, `lts: "Krypton"`, released 2026-11-30) or
**26.14.0** (`lts: "Lithium"`, released 2026-11-30). Source: [nodejs.org/dist/index.json](https://nodejs.org/dist/index.json).
24.23.0 is the smallest jump. Every library below supports both lines: Fastify CI tests Node 24 and 26 on
`windows-latest` ([fastify ci.yml](https://github.com/fastify/fastify/blob/main/.github/workflows/ci.yml)), and Vitest's
engines are `^22.12.0 || ^24.0.0 || >=26.0.0`.

## Front end (`web/`)

### Angular version: 22.3.0

- Latest stable is **22.3.0**, published 2026-11-18 (npm `time` for `@angular/core`).
- angular.dev lists v22 as **Active** (released 2026-06-03, active until 2027-06, LTS until 2028-06).
  Majors now ship **every 12 months** (6 months before v22), and **v23 is expected around June 2027**
  ([angular.dev/reference/releases](https://angular.dev/reference/releases)). No newer major will arrive during this project.
- **TypeScript:** Angular 22 requires `>=6.0.0 <6.1.0` ([versions table](https://angular.dev/reference/versions);
  `@angular/build` peerDependency `"typescript": ">=6.0 <6.1"`). npm `latest` for `typescript` is now **7.0.2**,
  so a bare `npm i typescript` installs a version Angular rejects. Pin `typescript@~6.0.3`.
- RxJS `^6.5.3 || ^7.4.0` is still a peer, used by `HttpClient` and the Material autocomplete examples.
- New projects use the `application` builder (esbuild, with Vite as the dev server)
  ([build-system-migration](https://angular.dev/tools/cli/build-system-migration)).

### UI component library: Angular Material 22.3.0

- It is first-party and versioned with Angular (`@angular/material@22.3.0` has peers `@angular/core ^22 || ^23`).
- It provides the tables, form fields, dialogs (delete-blocked lists) and autocomplete the map calls for.
- Its token-based theming can carry the comic, movie and Marvel-inspired themes the map wants to compare.
- Alternative: **Angular Aria** (`@angular/aria@22.3.0`, headless and accessible, with a "New" badge in the angular.dev nav)
  if the themes need markup Material resists. PrimeNG 22.1.6 exists but is third-party and lags Angular's minor versions.
  Using no library would mean hand-building the autocomplete and dialogs.

### Forms: Signal Forms

- `@angular/forms/signals` (`form`, `FormField`, validators such as `required`). The docs need Angular 21 or later and say Signal Forms
  "work best in new applications built with signals". Reactive forms "remain a solid choice" for existing apps
  ([guide/forms/signals/overview](https://angular.dev/guide/forms/signals/overview)).
- The v22 overview page has **no** developer-preview or experimental banner.
- Material autocomplete works with it: "`matAutocomplete` is compatible with `@angular/forms` and supports `FormField`,
  `FormsModule`, and `ReactiveFormsModule`" ([autocomplete.md in angular/components](https://github.com/angular/components/blob/main/src/material/autocomplete/autocomplete.md)).
- Fallback: reactive forms (the Material autocomplete examples still use `formControl`). Either is fine for a demo, but Signal Forms fit `httpResource` and signals best.

### Routing and data fetching

- Router: standard `@angular/router` with `provideRouter` and component input binding for `:id` params.
- Reads: **`httpResource`** returns signals (`value()`, `isLoading()`, `error()`, `hasValue()`), refetches when the signals it reads change,
  cancels stale requests, and accepts a `parse` option for Zod or Valibot. The v22 page shows no stability banner.
  It **advises against using it for POST or PUT** ([guide/http/http-resource](https://angular.dev/guide/http/http-resource)).
- Writes (create, update, delete, credit edits): `HttpClient` directly.

### Type-to-search picker over ~1,700 options

- Use `mat-autocomplete`. The docs' pattern is a custom filter that maps the input text to the shown options (same autocomplete.md).
- At this scale, **load the option list once** (about 1,700 `{id, name}` rows for People, about 1,100 for Characters, a few tens of KB of JSON)
  and filter in the browser with a `computed` signal. Cap the rendered options at around 50, because mat-autocomplete puts every option in the DOM.
  Don't render all 1,700 options, or opening the panel and typing gets sluggish.
- If lists grow or a server-side search is preferred, use an API `?q=` endpoint with SQL `LIKE ... LIMIT 50` behind a debounced signal.
  The map already settles on `LIKE` for global search.

### Tests

- Unit and component tests: **Vitest**. "New projects include `vitest` and `jsdom` by default." Karma is still supported but no longer the default
  ([guide/testing](https://angular.dev/guide/testing)). `@angular/build` peers `vitest ^4.0.8 || ^5.0.0`. Latest is 5.1.2.
- Smoke tests ("every page type renders, plus one round-trip per kind of edit"): **Playwright Test 1.65.2** against the running
  `web` and `api` pair. angular.dev doesn't prescribe an E2E tool; it mentions Playwright only as a browser provider for unit tests.
  Playwright's `webServer` config can start both servers, which suits a one-command run on Windows.

## API (`api/`)

### HTTP framework: Fastify 5.12.8

- It has first-class TypeScript type providers that infer request and response types from schemas, and built-in JSON Schema validation and serialization (Ajv).
- Fastify 5 is the current major (released 2024-09-17, end of LTS "TBD"; no v6 listed) ([fastify.dev LTS](https://fastify.dev/docs/latest/Reference/LTS/)).
  The LTS page's Node column (20, 22) is out of date. The repo's CI matrix tests **Node 24 and 26 on windows-latest, ubuntu-latest and macos-latest**.
- `fastify.inject()` gives in-process API smoke tests without opening a port.
- Express 5.3.0 would also work, but validation and typing must be added by hand. Fastify gives both through the type provider.
- `@fastify/cors` 11.4.3 if `web` calls the API cross-origin. A simpler option is the Angular dev-server proxy (`proxy.conf.json`), which avoids CORS.

### Validation: TypeBox via `@fastify/type-provider-typebox`

- fastify.dev lists three **official** type providers: `@fastify/type-provider-typebox`, `@fastify/type-provider-zod`
  and `@fastify/type-provider-json-schema-to-ts` ([Type-Providers](https://fastify.dev/docs/latest/Reference/Type-Providers/)).
- TypeBox schemas *are* JSON Schema, so Fastify's built-in Ajv validates and serializes them with no adapter.
  The docs install it as `npm i typebox @fastify/type-provider-typebox`. Use the new **`typebox`** package (1.4.7), not `@sinclair/typebox` (0.34.x).
  Provider 6.3.0 peers `typebox ^1.1.14`.
- Alternative: Zod 4.6.7 with `@fastify/type-provider-zod` 1.0.4 (peers `zod >=4.2.0`, `fastify ^5.5.0`).
  Pick it if the team prefers Zod's API, or wants the same schemas for `httpResource`'s `parse` in the browser.

### SQLite driver: `better-sqlite3` 13.2.0 (fallback `node:sqlite`)

**better-sqlite3 13.2.0** (published 2026-11-14, `engines.node >=22`):
- It is now built on **N-API** (`node-addon-api`, `"gypfile": false`), and the npm tarball **bundles prebuilt binaries**, including
  `prebuilds/win32-x64.node` and `win32-arm64.node`. Installing on Windows needs **no Visual Studio or node-gyp toolchain** (checked by
  `npm pack better-sqlite3@13.2.0` and listing the tarball). N-API binaries also don't need rebuilding on a Node upgrade.
- It has a synchronous API and `db.transaction(fn)`, which suit reference-checked deletes and multi-row credit edits.
- It doesn't ship TypeScript types. Use `@types/better-sqlite3` 9.6.0 (updated 2026-10-04). Its major version lags the package, so check new 13.x APIs against the README.
- It matches the map's settled choice of a "`better-sqlite3`-style driver".

**`node:sqlite` (built in), a viable zero-dependency alternative:**
- Stability **1.2, release candidate**, as of **v24.15.0** on the 24 line and v25.7.0 on current
  ([Node 24 docs](https://nodejs.org/docs/latest-v24.x/api/sqlite.html), [current docs](https://nodejs.org/api/sqlite.html)).
  The RC definition reads: "No further breaking changes are anticipated but may still occur"
  ([stability index](https://nodejs.org/api/documentation.html)).
- On the **installed 24.13.0** it is still experimental. Opening `marvel.db` with `DatabaseSync` worked (it read 27 tables) but printed
  `ExperimentalWarning: SQLite is an experimental feature`. After the required upgrade to 24.15 or later it is RC.
- It has an API similar to better-sqlite3 (`DatabaseSync`, `prepare().get/all/run`) and types bundled in `@types/node`. It has no `transaction()` helper (use `BEGIN`/`COMMIT` yourself).
- Choose it if avoiding any native dependency matters more than matching the map's "better-sqlite3-style" wording. Wrap the driver in a small `db.ts` module either way so swapping costs little.

### Running TypeScript

- `tsx` 4.23.15 (`tsx watch src/server.ts`) for development. It needs no build step and works on Windows.
- Use the same pinned **TypeScript 6.0.3** across the workspace so `web` and `shared` agree. Don't move `api` to TS 7 on its own while it shares types with Angular.

### Sharing types with `web/`: npm workspaces

- Root `package.json` with `"workspaces": ["web", "api", "shared"]` (npm 7 and later; npm 11.6.2 is installed). See the
  [npm workspaces docs](https://docs.npmjs.com/cli/using-npm/workspaces).
- `shared/` holds the DTO types (and, with TypeBox, the schemas, so that `Static<typeof PersonSchema>` is the single source).
  `web` imports them with **`import type`**, which keeps TypeBox out of the browser bundle.
- A single hoisted `node_modules` and one TypeScript version. Root scripts (for example `concurrently` 10.0.7) run `api` and `web` together.
- Lighter option: no workspaces, with a `tsconfig` path alias from `web` to `../shared`. Workspaces are cleaner and cost little.

## Open uncertainties

1. **Node upgrade is mandatory.** The ticket says "with the installed Node", but 24.13.0 fails Angular 22's engine check.
   `ng new` will refuse or warn. Upgrade to 24.23.0 or 26.14.0. This document assumes the upgrade.
2. **Signal Forms and `httpResource` stability:** neither v22 doc page shows a preview or experimental banner, but this
   research found no release note that explicitly declares them stable. Low risk for a demo. Reactive forms and `HttpClient` are the fallback.
3. **`@types/better-sqlite3` 9.6 vs package 13.2:** the types may miss APIs added in 13.x. The core API used here (`prepare`, `get`, `all`, `run`, `transaction`) is long-standing.
4. **Fastify's LTS page** still lists Node 20 and 22 for v5. Support for 24 and 26 is inferred from the repo's CI matrix, not from a documented support statement.
5. Versions are npm `latest` as of 2026-12-01. Pin exact versions at scaffold time.

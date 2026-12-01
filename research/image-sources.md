# Image sources for People, Movies, Series, Episodes and Characters

Research for [issue #3](https://github.com/CCAppDevs/marvel-database/issues/3) (map: #1). Researched 2026-12-01.
Scope: a **local, non-commercial demo** over `marvel.db`.

## Recommendation (TL;DR)

| Record | Count | Source chain, in order | Matching key |
|---|---|---|---|
| Movie | 38 | 1. TMDB poster → 2. placeholder | `Movie.IMDbID` → TMDB `/find` |
| Series | 29 | 1. TMDB poster → 2. placeholder | `Series.IMDbID` → TMDB `/find` |
| Episode | 482 | 1. TMDB still → 2. parent Series poster → 3. placeholder | `Episode.IMDbID` → TMDB `/find` |
| Person | 1,702 | 1. TMDB profile → 2. Wikidata P18 (Wikimedia Commons) → 3. placeholder | `Person.IMDbID` → TMDB `/find`; Wikidata P345 |
| Character | 1,105 | 1. MCU Wiki (Fandom) page image → 2. Marvel Database (Fandom) `(Earth-616)` page image → 3. placeholder | `CharacterName` (then `RealName`) as page title |

Sign-up the human must do: **one free TMDB account plus an API key** (see below). Nothing else needs a key: Wikidata, Wikimedia Commons and both Fandom wikis are read anonymously over the MediaWiki API. The **Marvel developer API is gone** and should not be planned for.

Rough storage at recommended sizes: **about 75 MB** (range 50–150 MB). Originals would be about 1.5–2 GB. Details below.

---

## 1. TMDB (The Movie Database)

### Sign-up and key
- Free for non-commercial use with attribution: "Our API is free to use for non-commercial purposes as long as you attribute TMDB as the source of the data and/or images." ([TMDB FAQ](https://developer.themoviedb.org/docs/faq))
- Getting a key: create a TMDB account, then "click the API link from within your account settings page", on a desktop browser, and agree to the terms of use before a key is issued. ([Getting started](https://developer.themoviedb.org/docs/getting-started)) (The settings page is understood to show both a v3 API key and a v4 read access token; the getting-started page does not confirm this.)
- The image CDN itself (`https://image.tmdb.org/t/p/...`) needs no key; only the metadata lookups do (verified: a poster fetched anonymously returned HTTP 200).

### Terms that matter here
- Non-commercial only; commercial use needs a written agreement ([API Terms of Use](https://www.themoviedb.org/api-terms-of-use), §2.A).
- **Attribution:** "You must use the TMDB logo to identify Your use of TMDB" and state that the application "is not endorsed, certified, or otherwise approved by TMDB" (Terms §3). The FAQ gives the exact notice: "This product uses the TMDB API but is not endorsed or certified by TMDB.", the logo must be an approved one, less prominent than the app's own, and attribution can live in an About or Credits section ([FAQ](https://developer.themoviedb.org/docs/faq)).
- **Caching:** you may not "Cache, for longer than 6 months, any information obtained through or from TMDB" (Terms §1.C). For a demo that stores images locally, this means **re-fetch (or re-validate) within 6 months**, or treat the local copy as a cache with a date. Store a `fetched_at` timestamp per image.
- On termination, purge all TMDB content including caches (Terms §1.D).
- TMDB does not own the images: "We do not claim ownership of any of the images or data in the API." ([FAQ](https://developer.themoviedb.org/docs/faq)) The images are studio and fan uploads; TMDB's licence is to its API, not a copyright licence to the pictures. Fine for a private local demo; not a basis for republishing.

### Rate limits
- The old limit (40 requests per 10 seconds) is disabled. Upper limits "sit somewhere in the 40 requests per second range" and "could change at any time"; "respect the `429` if you receive one." ([Rate limiting](https://developer.themoviedb.org/docs/rate-limiting))
- The whole job is about 2,250 `/find` calls (one per Person, Movie, Series and Episode), so at a polite 5–10 requests per second it finishes in a few minutes.

### Lookup by IMDb ID
- `GET /3/find/{external_id}?external_source=imdb_id` supports IMDb IDs for **Movies, TV shows, TV episodes and People** (not seasons). The response has `movie_results`, `tv_results`, `tv_episode_results`, `person_results` and `tv_season_results`. ([Find by ID](https://developer.themoviedb.org/reference/find-by-id))
- Image fields: `poster_path` (movie, TV), `still_path` (episode), `profile_path` (person).
- Episode fallback when `/find` misses: `/find` the parent Series by IMDb ID, then `GET /3/tv/{id}/season/{n}/episode/{m}` using `Season`/`Episode` numbers from `marvel.db`.

### Image sizes
Sizes from `/configuration` ([Configuration](https://developer.themoviedb.org/reference/configuration-details)):

| Type | Sizes |
|---|---|
| poster | w92, w154, w185, w342, w500, w780, original |
| profile | w45, w185, h632, original |
| still | w92, w185, w300, original |
| backdrop | w300, w780, w1280, original |

Measured, one movie poster: w185 = 19 KB, w342 = 32 KB, w500 = 81 KB, original = 510 KB.

### Expected coverage
- **Movies and Series:** effectively 100% for MCU titles (major studio releases).
- **Episode stills:** high. Spot checks on TMDB: *Agents of S.H.I.E.L.D.* season 3 had stills for 22 of 22 episodes; *Echo* season 1 had 5 of 5. Expect 95% or more; animated and older Netflix shows are worth checking in the real run.
- **People:** cast is well covered (e.g. Terence Rosemore, a bit-part actor in the database, has a TMDB photo). **Crew is weaker:** 673 of the 1,702 People are crew-only (writers, directors, producers and so on), and many minor crew on TMDB have no photo (in one search, Julie Herrin had a photo but most similar crew names did not). Guess: 85–95% for cast, 50–70% for crew-only People. Not measured with the API because no key was available.
- **Characters:** **TMDB has no Character images.** In credits, `character` is a plain string; the only image is `profile_path`, the performer's photo ([TV season credits](https://developer.themoviedb.org/reference/tv-season-credits)). Showing the actor's headshot as the Character's image is a possible extra fallback, but it shows the wrong thing and duplicates the Person image, so it is left out of the chain.

## 2. Wikidata and Wikimedia Commons

- **Matching:** Wikidata property P345 holds IMDb IDs, so one SPARQL query per batch of IDs maps `nm…`/`tt…` to a Wikidata item, and P18 ("image") gives a Commons file. P18 values must be files on Wikimedia Commons ([P18](https://www.wikidata.org/wiki/Property:P18)), so they are freely licensed, apart from personality rights.
- **Measured coverage** (random samples matched by IMDb ID through the Wikidata Query Service, 2026-12-01):

  | Sample | On Wikidata | With P18 image |
  |---|---|---|
  | People, 100 random | 80 | **48** |
  | Crew-only People, 100 random | 70 | **28** |
  | Movies, all 38 | 38 | 4 (not posters; posters are copyrighted) |
  | Series, all 29 | 29 | 1 |
  | Episodes, 100 random | 88 | **0** |

  So Wikidata is useful only as a **second source for People**, filling some crew gaps TMDB leaves. It is useless for Movies, Series and Episodes because posters and stills are not free.
- **Thumbnails and licence data:** `action=query&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=300` on commons.wikimedia.org returns a scaled URL and the licence and artist metadata (`extmetadata` is costly, so batch a few at a time) ([API:Imageinfo](https://www.mediawiki.org/wiki/API:Imageinfo)).
- **Attribution:** credit the author, name the licence, and link the licence where it requires that ([Commons: Reusing content outside Wikimedia](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia)). Store author, licence and file-page URL per image, and show them on hover or on a credits page.
- **Etiquette:** no hard read limit, but send requests in series, not in parallel, and use `maxlag` for batch jobs ([API:Etiquette](https://www.mediawiki.org/wiki/API:Etiquette)). A descriptive User-Agent with contact info is **required**; a missing or generic one can get HTTP 403 ([WMF User-Agent policy](https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_User-Agent_Policy)).
- No sign-up, no key.

## 3. Fandom wikis (Characters)

Two wikis, both standard MediaWiki with an open `api.php` (no key; verified anonymously with `curl`):
- **Marvel Cinematic Universe Wiki**, `https://marvelcinematicuniverse.fandom.com/api.php`, for MCU depictions.
- **Marvel Database**, `https://marvel.fandom.com/api.php`, for comic art. Page titles carry a universe suffix: `(Earth-616)` is mainstream comics and `(Earth-199999)` is the MCU.

### API call
`action=query&titles=A|B|…&redirects=1&prop=pageimages&piprop=name|original|thumbnail&pithumbsize=300`, up to 50 titles per call. `pageimages` returns the page's lead (infobox) image ([API:Pageimages](https://www.mediawiki.org/wiki/API:Pageimages)). On Wikipedia `pilicense` defaults to `free`, but on Fandom the lead image is returned even though it is non-free (verified: Hela and Happy Hogan both return infobox images).

Thumbnails: Fandom URLs accept `/revision/latest/scale-to-width-down/{px}`, and the CDN served WebP to `curl`. Measured at 300 px wide: 14–61 KB. Originals: 207–410 KB as WebP, and the median original width in the sample was 944 px.

### Measured match rate (150 random Characters from `marvel.db`)
On the **MCU Wiki** with an exact title match (`CharacterName` as the title, following redirects):
- **106 of 150 (71%) matched a page with an image**, 2 matched a page without one, 42 had no page under that title. No disambiguation pages were hit.
- The 42 misses are mostly **title-format differences**: honorifics and ranks (`Dr. Seth Honicky` → `Seth Honicky`, `Captain Tom Ridenhour` → `Tom Ridenhour`, `Col. Morty Bennett`), first names only (`Melina` → `Melina Vostokoff`, `Wenwu` → `Xu Wenwu`, `Sylvie` → `Sylvie Laufeydottir`), nicknames in quotes (`Wilfred 'Freddy' Malick`), and "Young X" variants (`Young Natasha`, `Young Trish`).
- **Full-text search** (`list=search`, top hit) returned something for all 42, but blind acceptance is unsafe. About half were right (`Judge Price` → `Price (Judge)`, `Detective Sunday` → `Ruth Sunday`) and the rest wrong: `Rhodey Skrull` → `Skrulls`, `Armed Guard` → a film credits page, `Young Natasha` → the actress `Ever Anderson`, `The Intruder` → a vehicle.
- Suggested matching ladder: (1) exact title plus redirects; (2) title after stripping honorifics, ranks and quoted nicknames; (3) `RealName` when set (only 90 Characters have one); (4) search top hit, **accepted only** if it is in the Characters category or its title contains every token of the cleaned name; (5) otherwise no match. Expect about 80–85% overall. Generic extras (`Armed Guard`, `Brunette Zealot`, `On-Set She-Hulk Reference`) will and should end up with the placeholder.
- Store the matched wiki page title in the database (or in a sidecar table) so a human can fix bad matches by hand.

### Comic art (Marvel Database)
- Search on `marvel.fandom.com` with the Character's name generally ranks the `(Earth-616)` page first for real comic characters (sampled: `Leland Owlsley`, `Jemma Simmons`, `Jeffrey Mace`, `Lorelei`, `Mary Walker` → `… (Earth-616)`). Characters invented for the screen have **no 616 page** (e.g. `Seth Dormer`, `Albert Thompson` exist only as `(Earth-199999)`), which is fine because they hit the MCU Wiki first.
- Name differences again: `Leo Fitz` → `Leopold Fitz`, `Mr. Immortal` → `Craig Hollis`, `Silver Surfer` → `Norrin Radd`, `Happy Hogan` → `Harold Hogan`. The MCU Wiki page's infobox often gives the real name, which helps form the 616 title.
- Lead images exist and are large (sampled 616 pages: 720–2,800 px tall).
- In practice comic art is needed only for the roughly 15–20% of Characters that miss on the MCU Wiki, and many of those are screen-only extras with no comic counterpart. Expect comics to fill only a few percent more. It is the lowest-value step in the chain.

### Licence and terms
- Both wikis report `rightsinfo` **CC-BY-SA** (via `meta=siteinfo`), which covers the **text**. The MCU Wiki's Copyrights page: "Except where otherwise specified, the text on Wikia sites is licensed under … CC-BY-SA."
- The **images are not CC-BY-SA**. They are studio screenshots, posters and comic scans hosted under a US **fair use** claim. For example, `File:Hela_Infobox.png` is tagged `{{Poster}}`: "It is believed that such poster images may be exhibited on the Marvel Cinematic Universe Wiki under the fair use provision…". That claim covers Fandom's own use, not ours. For a **private, local, non-commercial** demo the risk is negligible, but the images should not be redistributed (for example, do not commit them to a public repo). See open question 1.
- Fandom's own Terms of Use and licensing pages (`www.fandom.com/terms-of-use`, `/licensing`) could not be read: Cloudflare challenge or HTTP 402 to automated clients. Whether they restrict automated API reads is **unverified**. The `api.php` endpoints answered anonymous requests normally. Follow MediaWiki etiquette: serial requests, a descriptive User-Agent and a short sleep between calls.

## 4. Marvel developer API: gone

`https://developer.marvel.com/` now returns **301 → `https://www.marvel.com`**, and `https://gateway.marvel.com/v1/public/characters` returns **HTTP 500** (both checked 2026-12-01). Marvel has published no shutdown notice that could be found. Third-party catalogs report the same redirect and 500s since at least mid-2026. Do not plan on it.

## 5. Storage estimate

Recommended sizes: posters w342, episode stills w300, People profiles w185, Character thumbnails 300 px wide.

| Record | Count | Size | Typical bytes | Subtotal |
|---|---|---|---|---|
| Movie poster | 38 | w342 (w500) | 32 KB (81 KB) | 1.2 MB (3 MB) |
| Series poster | 29 | w342 (w500) | 32 KB (81 KB) | 1 MB (2.4 MB) |
| Episode still | 482 | w300 | ~20 KB | ~10 MB |
| Person profile | 1,702 | w185 (h632) | ~15 KB (~70 KB) | ~25 MB (~120 MB) |
| Character | 1,105 | 300 px | ~35 KB (14–61 KB) | ~40 MB |
| **Total** | ~3,350 | | | **~75 MB** (~170 MB at the larger sizes) |

Originals would be about 0.5 MB each across about 3,350 files, so **1.5–2 GB**. That is not worth it for a demo. Either storage choice (files on disk or BLOBs in the database) handles 75 MB easily, but adding 75 MB of BLOBs would make `marvel.db` several times larger, and ADR 0001 has the SQL scripts regenerated from it.

## 6. Per-image metadata to keep

To meet attribution rules and allow re-fetch or manual fixes, store per record: `source` (`tmdb` / `commons` / `mcu-wiki` / `marvel-db-wiki` / `placeholder`), `source_id` (TMDB path, Commons file name, wiki page title), `source_url`, `licence` and `author` (Commons), and `fetched_at` (for TMDB's 6-month rule).

## Open questions and uncertainties

1. **Fandom images are fair-use, non-free material.** This is acceptable for a private local demo. If the repo is public, keep downloaded images out of git (`.gitignore`) and fetch them with the script. This is a decision for the storage ticket.
2. **Fandom Terms of Use** could not be read (bot challenge). Whether they restrict API scraping is unverified; a human should skim https://www.fandom.com/terms-of-use in a browser.
3. **TMDB coverage for crew-only People** is an estimate from spot checks, not an API measurement (no key was available). The first real run should log hit rates.
4. TMDB's **6-month cache limit** technically applies to stored images; a demo can re-run the fetch script, or the team can choose to accept it.
5. The 80–85% Character match rate after cleanup is extrapolated from 150 samples; the tail of extras (guards, reporters, "Young X") will be placeholders whatever the source.

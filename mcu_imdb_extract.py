#!/usr/bin/env python3
"""
mcu_imdb_extract.py - pull MCU film + TV data out of IMDb's non-commercial datasets.

Run on your own computer (Python 3.9+, standard library only):
    python3 mcu_imdb_extract.py

It downloads 6 files from https://datasets.imdbws.com/ (~1.6 GB total, cached in ./imdb_raw/
so re-runs skip the download), streams through them, keeps only the MCU titles below, and writes
small CSVs plus a zip to ./mcu_imdb_extract/. Attach mcu_imdb_extract.zip to the chat.

Expect 10-30 minutes depending on your connection; the big file is title.principals.
IMDb data is for personal and non-commercial use: https://developer.imdb.com/non-commercial-datasets/
"""
import csv, gzip, os, re, shutil, sys, time, urllib.request

BASE_URL = "https://datasets.imdbws.com/"
FILES = ["title.basics", "title.episode", "title.principals", "title.crew", "title.ratings", "name.basics"]
RAW_DIR, OUT_DIR = "imdb_raw", "mcu_imdb_extract"
csv.field_size_limit(10**9)

# (title as you'd search for it, first-air year). Matched against IMDb's own titles; check the printed table.
SERIES = [
    ("Agents of S.H.I.E.L.D.", 2013), ("Agent Carter", 2015), ("Daredevil", 2015), ("Jessica Jones", 2015),
    ("Luke Cage", 2016), ("Iron Fist", 2017), ("The Defenders", 2017), ("The Punisher", 2017),
    ("WandaVision", 2021), ("The Falcon and the Winter Soldier", 2021), ("Loki", 2021), ("What If...?", 2021),
    ("Hawkeye", 2021), ("Moon Knight", 2022), ("Ms. Marvel", 2022), ("She-Hulk: Attorney at Law", 2022),
    ("Werewolf by Night", 2022), ("The Guardians of the Galaxy Holiday Special", 2022),
    ("Secret Invasion", 2023), ("Echo", 2024), ("Agatha All Along", 2024),
    ("Your Friendly Neighborhood Spider-Man", 2025), ("Daredevil: Born Again", 2025), ("Ironheart", 2025),
    ("Eyes of Wakanda", 2025), ("Marvel Zombies", 2025), ("Wonder Man", 2026),
    ("The Punisher: One Last Kill", 2026), ("VisionQuest", 2026),
]
# If the printed table shows a wrong or missing match, put the right IMDb ID here and re-run, e.g.
# OVERRIDES = {"Daredevil": "tt3322312"}
OVERRIDES = {}

# The 38 films already in the database (cast cross-check + IMDb person IDs for existing people).
FILMS = ["tt0371746", "tt0800080", "tt1228705", "tt0848228", "tt1300854", "tt2395427", "tt3498820", "tt2250912",
         "tt4154756", "tt4154796", "tt0458339", "tt1981115", "tt1843866", "tt4154664", "tt0800369", "tt3501632",
         "tt2015381", "tt3896198", "tt0478970", "tt5095030", "tt1211837", "tt1825683", "tt6320628", "tt3480822",
         "tt9376612", "tt9032400", "tt10872600", "tt9419884", "tt10648342", "tt9114286", "tt10954600", "tt6791350",
         "tt10676048", "tt6263850", "tt14513804", "tt20969586", "tt10676052", "tt22084616"]

SERIES_TYPES = {"tvSeries", "tvMiniSeries", "tvSpecial", "tvMovie", "tvShort"}


def norm(s):
    s = s.lower().replace("marvel's", "").replace("marvel studios'", "")
    return re.sub(r"[^a-z0-9]", "", s)


def download():
    os.makedirs(RAW_DIR, exist_ok=True)
    for f in FILES:
        path = os.path.join(RAW_DIR, f + ".tsv.gz")
        if os.path.exists(path) and os.path.getsize(path) > 0:
            print(f"  have {path}")
            continue
        print(f"  downloading {f}.tsv.gz ...", flush=True)
        tmp = path + ".part"
        with urllib.request.urlopen(BASE_URL + f + ".tsv.gz") as r, open(tmp, "wb") as out:
            shutil.copyfileobj(r, out, 1 << 20)
        os.replace(tmp, path)


def rows(name):
    """Stream a gzipped IMDb TSV as dicts; '\\N' becomes ''."""
    with gzip.open(os.path.join(RAW_DIR, name + ".tsv.gz"), "rt", encoding="utf-8", newline="") as fh:
        reader = csv.reader(fh, delimiter="\t", quoting=csv.QUOTE_NONE)
        header = next(reader)
        for r in reader:
            yield {k: ("" if v == "\\N" else v) for k, v in zip(header, r)}


def write(name, fieldnames, data):
    with open(os.path.join(OUT_DIR, name), "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=fieldnames, extrasaction="ignore")
        w.writeheader()
        w.writerows(data)
    print(f"  wrote {name}: {len(data)} rows")


def main():
    t0 = time.time()
    print("1/7 Downloading IMDb files"); download()
    os.makedirs(OUT_DIR, exist_ok=True)

    print("2/7 Resolving series titles")
    wanted = {norm(t): (t, y) for t, y in SERIES if t not in OVERRIDES}
    candidates = {t: [] for t, _ in SERIES}
    for r in rows("title.basics"):
        if r["titleType"] not in SERIES_TYPES:
            continue
        for key in {norm(r["primaryTitle"]), norm(r["originalTitle"])}:
            if key in wanted:
                t, y = wanted[key]
                if r["startYear"] and abs(int(r["startYear"]) - y) <= 1:
                    candidates[t].append(r)
    series = {}
    print(f"  {'Series':45} {'IMDb ID':12} {'type':14} years      IMDb title")
    for t, y in SERIES:
        if t in OVERRIDES:
            series[t] = OVERRIDES[t]; print(f"  {t:45} {OVERRIDES[t]:12} (override)"); continue
        c = {r["tconst"]: r for r in candidates[t]}.values()
        c = sorted(c, key=lambda r: (r["titleType"] not in ("tvSeries", "tvMiniSeries", "tvSpecial"),
                                     abs(int(r["startYear"]) - y)))
        if not c:
            print(f"  {t:45} NOT FOUND - add to OVERRIDES"); continue
        r = c[0]; series[t] = r["tconst"]
        flag = "  <-- CHECK (several matches)" if len(c) > 1 else ""
        print(f"  {t:45} {r['tconst']:12} {r['titleType']:14} {r['startYear']}-{r['endYear'] or '':4}  {r['primaryTitle']}{flag}")
    series_ids = set(series.values())

    print("3/7 Finding episodes")
    episodes = [r for r in rows("title.episode") if r["parentTconst"] in series_ids]
    ep_ids = {r["tconst"] for r in episodes}
    print(f"  {len(episodes)} episodes")

    keep = series_ids | ep_ids | set(FILMS)
    print("4/7 Title details")
    basics = {r["tconst"]: r for r in rows("title.basics") if r["tconst"] in keep}

    print("5/7 Cast and crew (largest file, be patient)")
    principals = [r for r in rows("title.principals") if r["tconst"] in keep]
    crew = [r for r in rows("title.crew") if r["tconst"] in keep]
    ratings = [r for r in rows("title.ratings") if r["tconst"] in keep]

    print("6/7 People")
    people_ids = {r["nconst"] for r in principals}
    for r in crew:
        people_ids.update(x for x in (r["directors"] + "," + r["writers"]).split(",") if x)
    people = [r for r in rows("name.basics") if r["nconst"] in people_ids]

    print("7/7 Writing CSVs")
    write("series.csv", ["search_title", "tconst", "titleType", "primaryTitle", "startYear", "endYear"],
          [dict(search_title=t, **{k: basics.get(i, {}).get(k, "") for k in
                ("tconst", "titleType", "primaryTitle", "startYear", "endYear")}) | {"tconst": i}
           for t, i in series.items()])
    ep_rows = []
    for e in episodes:
        b = basics.get(e["tconst"], {})
        ep_rows.append(dict(e, primaryTitle=b.get("primaryTitle", ""), startYear=b.get("startYear", ""),
                            runtimeMinutes=b.get("runtimeMinutes", ""), titleType=b.get("titleType", "")))
    write("episodes.csv", ["tconst", "parentTconst", "seasonNumber", "episodeNumber", "primaryTitle",
                           "startYear", "runtimeMinutes", "titleType"], ep_rows)
    write("films.csv", ["tconst", "primaryTitle", "startYear", "runtimeMinutes"],
          [basics[f] for f in FILMS if f in basics])
    write("principals.csv", ["tconst", "ordering", "nconst", "category", "job", "characters"], principals)
    write("crew.csv", ["tconst", "directors", "writers"], crew)
    write("ratings.csv", ["tconst", "averageRating", "numVotes"], ratings)
    write("people.csv", ["nconst", "primaryName", "birthYear", "deathYear", "primaryProfession"], people)

    zip_path = shutil.make_archive(OUT_DIR, "zip", OUT_DIR)
    print(f"\nDone in {(time.time() - t0) / 60:.1f} min. Attach {zip_path} to the chat.")
    print("Check the series table above first: every line should match the right show.")


if __name__ == "__main__":
    sys.exit(main())

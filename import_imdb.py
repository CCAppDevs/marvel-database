#!/usr/bin/env python3
"""
import_imdb.py - load the CSVs written by mcu_imdb_extract.py into marvel.db (standard library only).

    python import_imdb.py [DB] [CSV_DIR] [--film-credits] [--dry-run] [--verbose]

DB defaults to marvel.db, CSV_DIR to mcu_imdb_extract. Everything runs in one transaction that is rolled
back if anything fails or PRAGMA foreign_key_check reports a violation. Re-running is a no-op: every insert
is keyed on a natural key (IMDb tconst / nconst, or the composite primary key) and every update only fills NULLs.

Schema additions (all 3NF; same conventions as marvel-additional-data.sql: NULL = not published, never guessed)
  Person.IMDbID (nconst, unique)    Person.BirthYear / DeathYear: IMDb only gives years. They are filled only
                                    when the full BirthDate / DeathDate is unknown (CHECK enforces "one or the
                                    other"), so the year never duplicates a stored date. Read the year with
                                    COALESCE(CAST(strftime('%Y', BirthDate) AS INTEGER), BirthYear).
  Movie.IMDbVotes                   vote count belonging to IMDBRating (unique index added on Movie.IMDbID).
  Role.IsVoice                      1 when the credit says "(voice)", NULL when not stated (depends on the whole
                                    role key, so it belongs on the role row).
  SeriesFormat                      lookup for IMDb titleType (TV Series, Miniseries, TV Special, ...).
  Series                            one row per show/special: IMDbID, years, rating, votes. PhaseID is only set
                                    for standalone specials that have no seasons; shows get their phase per season.
  Season (SeriesID, SeasonNumber)   natural key; PhaseID lives here because a show can span phases (Loki S1 = 4,
                                    S2 = 5).
  Episode                           IMDbID, SeriesID + SeasonNumber (composite FK to Season, so SeriesID is not
                                    derived from a surrogate season id), number, title, year, runtime, rating, votes.
  SeriesRole / EpisodeRole          cast billed on the series (top-billed regulars, or a special's cast) and on
                                    individual episodes; same key shape as Role (CharacterID, PersonID, title).
  SeriesCrew / EpisodeCrew          same shape as MovieCrew.
  CrewRole                          new rows: Creator, Story, Executive Producer, Cinematographer, Editor,
                                    Production Designer, Casting Director (TV credits need them).
  Profession / PersonProfession     IMDb primaryProfession (up to three per person), as a many-to-many.

People matching (nconst -> PersonID), in order; nothing is ever merged on a guess:
  1. Person.IMDbID already set (previous run).
  2. Film evidence: the nconst is credited on one of the 38 films (principals or crew.csv) and exactly one
     Person already linked to that film (Role or MovieCrew) has the same folded name (PersonName or BirthName;
     accents, case and punctuation ignored).
  3. Film character evidence: an actor principal whose IMDb character resolves to a character that the
     curated Role table gives to exactly one still-unmatched Person in that film, and the two names share a
     word of 3+ letters (e.g. a stage-name variant).
  Conflicts (one nconst -> two people, or two nconsts -> one person) are reported and left unmatched.
  4. Name only, and only for people we are about to import TV/film credits for: exactly one unmatched Person
     with that folded name, exactly one nconst with that name in people.csv, and the IMDb professions fit what
     the person does in the db (actor/actress for Role, director/writer/composer/producer for MovieCrew).
     Otherwise the credit is skipped and reported (Person.PersonName is UNIQUE, and we never create a twin).
  5. Otherwise a new Person is created. If the name already belongs to a *different* IMDb person, the new row is
     named "Name (nmXXXXXXX)" so PersonName stays unique and stable across runs.

Character matching (IMDb character string -> CharacterID):
  Cleaning: parse the JSON array; each element is a separate character; "(voice)" sets IsVoice; credits marked
  "(archive footage)" or with category archive_footage/archive_sound are skipped (the films' Role table excludes
  archive footage too); other parentheticals ("(uncredited)", "(as ...)") are dropped. Self/Himself/Herself/
  Narrator/Additional Voices/etc. are junk and skipped.
  Keys: every existing CharacterName and RealName, their " / " parts, parenthetical contents, "The X" -> "X",
  and first/middle + last name of a RealName with 3+ words (Robert Bruce Banner -> "Bruce Banner"); plus the
  ALIASES table below; plus aliases learned from the films (an actor with exactly one unresolved IMDb character
  and exactly one unexplained curated Role in the same film). A key that points at two characters is dropped.
  Lookup tries the whole string, then each " / " part, then a quoted nickname, then the string without a
  title/variant prefix (Agent, Dr., Young, Zombie ...). Stripped forms only *match*, they never create; a stored
  name that starts with such a prefix is also indexed without it when two or more words remain
  ('Agent Phil Coulson' answers to 'Phil Coulson', but 'Captain Carter' does not answer to 'Carter').
  New characters: created only for strings that look like a proper name. Strings with digits or '#', or made
  only of generic words ("Hydra Agent", "Nurse", "Guard #2") are skipped and counted. "Real / Alias" strings
  create CharacterName = alias, RealName = real name (the db names characters by hero name).
"""
import argparse, csv, json, os, re, sqlite3, sys, unicodedata
from collections import defaultdict

csv.field_size_limit(10**9)

# --------------------------------------------------------------------------------------------------------------
# Curated knowledge (edit here)
# --------------------------------------------------------------------------------------------------------------
# IMDb character string -> existing CharacterName. Only names that the automatic keys cannot derive.
ALIASES = {
    "Tony Stark": "Iron Man", "Steve Rogers": "Captain America", "Natasha Romanoff": "Black Widow",
    "Natasha Romanova": "Black Widow", "Bruce Banner": "The Hulk", "Clint Barton": "Hawkeye",
    "Rhodey": "War Machine", "James Rhodes": "War Machine", "Bucky Barnes": "Winter Soldier", "Bucky": "Winter Soldier",
    "Sam Wilson": "Falcon", "Peter Parker": "Spider-Man", "Peter Quill": "Star-Lord", "Starlord": "Star-Lord",
    "Thunderbolt Ross": "Thaddeus Ross", "Aunt May": "May Parker", "Ned": "Ned Leeds",
    "Wanda": "Scarlet Witch", "J.A.R.V.I.S.": "JARVIS", "Hope Van Dyne": "Wasp", "Scott Lang": "Ant-Man",
}
# Phase per season, keyed by series.csv's search_title (the extractor's SERIES list). Only officially published
# placements; anything missing stays NULL (Netflix/ABC shows are not part of the phases).
SEASON_PHASES = {
    ("WandaVision", 1): 4, ("The Falcon and the Winter Soldier", 1): 4, ("Loki", 1): 4, ("What If...?", 1): 4,
    ("Hawkeye", 1): 4, ("Moon Knight", 1): 4, ("Ms. Marvel", 1): 4, ("She-Hulk: Attorney at Law", 1): 4,
    ("Secret Invasion", 1): 5, ("Loki", 2): 5, ("What If...?", 2): 5, ("Echo", 1): 5, ("Agatha All Along", 1): 5,
    ("What If...?", 3): 5, ("Your Friendly Neighborhood Spider-Man", 1): 5, ("Daredevil: Born Again", 1): 5,
    ("Ironheart", 1): 5,
}
# Standalone specials (no seasons): phase stored on Series.
SPECIAL_PHASES = {"Werewolf by Night": 4, "The Guardians of the Galaxy Holiday Special": 4}

SERIES_FORMATS = {"tvSeries": "TV Series", "tvMiniSeries": "Miniseries", "tvSpecial": "TV Special",
                  "tvMovie": "TV Movie", "tvShort": "TV Short"}
NEW_CREW_ROLES = ["Creator", "Story", "Executive Producer", "Cinematographer", "Editor", "Production Designer",
                  "Casting Director"]
SIMPLE_CREW = {"director": "Director", "composer": "Composer", "cinematographer": "Cinematographer",
               "editor": "Editor", "production_designer": "Production Designer",
               "casting_director": "Casting Director"}
FILM_CREW_ROLES = {"Director", "Screenwriter", "Composer", "Producer"}   # scope of the curated MovieCrew table
SKIP_CATEGORIES = {"self", "archive_footage", "archive_sound"}

JUNK_CHARACTERS = {"self", "himself", "herself", "themselves", "themself", "narrator", "additionalvoices",
                   "additionalvoice", "various", "variouscharacters", "uncredited", "cameo", "host", "voice", ""}
RESOLVE_PREFIXES = ["agent", "dr", "doctor", "detective", "director", "general", "colonel", "major", "captain",
                    "sergeant", "sgt", "officer", "president", "secretary", "senator", "king", "queen", "prince",
                    "princess", "lord", "lady", "mr", "mrs", "ms", "miss", "young", "teen", "teenage", "kid",
                    "little", "older", "old", "elderly", "future", "zombie", "variant", "alternate"]
GENERIC_WORDS = set("""
the a an of and in on at to from with for young old older little teen teenage female male man woman men women boy
girl kid kids child children baby guy lady gentleman person people
agent agents guard guards nurse doctor dr officer officers cop cops police detective sergeant lieutenant captain
soldier soldiers trooper marine marines pilot guard driver cab taxi bus driver waiter waitress bartender
reporter anchor journalist newscaster news tv host announcer chef cook clerk cashier receptionist secretary assistant
technician tech scientist scientists engineer lawyer attorney judge juror jury prosecutor bailiff witness
priest nun monk teacher student students professor principal coach mother father mom dad son daughter brother
sister wife husband friend friends neighbor neighbour stranger customer patient prisoner inmate inmates thug thugs
henchman henchmen goon goons gangster mobster member members worker workers employee staff manager boss leader
stunt stunts double stand photo fan fans tourist pedestrian bystander civilian civilians citizen villager villagers crowd mourner passenger
security hospital prison bank hotel bar club restaurant store shop office street city army navy military
shield s h i e l d hydra fbi cia nypd swat dea atf ice usaf kree skrull skrulls asgardian alien aliens creature
monster zombie zombies vampire vampires robot drone hacker sniper assassin mercenary bodyguard paramedic emt
firefighter fireman ranger warden ceo intern dancer singer musician photographer actor actress
first second third fourth fifth lead head chief senior junior deputy special assistant general colonel major
private corporal commander admiral director minister ambassador senator mayor governor president councilman
""".split())


# --------------------------------------------------------------------------------------------------------------
# Text helpers
# --------------------------------------------------------------------------------------------------------------
_FOLD = str.maketrans({"ı": "i", "ø": "o", "Ø": "O", "ł": "l", "Ł": "L", "æ": "ae", "Æ": "AE", "ß": "ss",
                       "đ": "d", "Đ": "D", "œ": "oe", "Œ": "OE", "þ": "th"})


def words(s):
    """Accent-folded lowercase words."""
    s = unicodedata.normalize("NFKD", (s or "").translate(_FOLD))
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    return re.findall(r"[a-z0-9]+", s)


def key(s):
    """Compact comparison key: 'J.A.R.V.I.S.' == 'Jarvis', 'Zoë Saldaña' == 'Zoe Saldana'."""
    return "".join(words(s))


def as_int(v):
    try:
        return int(v)
    except (TypeError, ValueError):
        return None


def as_float(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def parse_characters(raw):
    if not raw:
        return []
    try:
        val = json.loads(raw)
        return [str(x) for x in val] if isinstance(val, list) else [str(val)]
    except ValueError:
        return [raw]


def clean_character(raw):
    """-> (clean name or None, is_voice, is_archive)."""
    low = raw.lower()
    voice = "(voice" in low
    archive = "archive" in low
    name = re.sub(r"\([^)]*\)", " ", raw)               # (voice), (uncredited), (as ...), (archive footage)
    name = re.sub(r"\s+", " ", name).strip(" \t-,;:")
    if key(name) in JUNK_CHARACTERS or key(name).startswith("self"):
        return None, voice, archive
    return name, voice, archive


def split_parts(name):
    return [p.strip() for p in re.split(r"\s+/\s+|\s*/\s+|\s+/\s*", name) if p.strip()]


def nickname_forms(name):
    """James 'Rhodey' Rhodes -> ['James Rhodes', 'Rhodey'] (apostrophes inside words are left alone)."""
    m = re.search(r"(^|\s)[\"'“‘]([^\"'”’]+)[\"'”’](\s|$)", name)
    if not m:
        return []
    return [re.sub(r"\s+", " ", name[:m.start()] + " " + name[m.end():]).strip(), m.group(2).strip()]


def is_generic(name):
    if re.search(r"[0-9#]", name):
        return True
    w = words(name)
    return not w or all(x in GENERIC_WORDS for x in w)


# --------------------------------------------------------------------------------------------------------------
# Importer
# --------------------------------------------------------------------------------------------------------------
class Report:
    def __init__(self, verbose):
        self.verbose = verbose
        self.sections = defaultdict(list)
        self.counters = defaultdict(int)

    def add(self, section, line):
        if line not in self.sections[section]:
            self.sections[section].append(line)

    def count(self, name, n=1):
        self.counters[name] += n

    def dump(self):
        limit = None if self.verbose else 25
        for section, lines in self.sections.items():
            print(f"\n{section} ({len(lines)})")
            for line in lines[:limit]:
                print("  " + line)
            if limit and len(lines) > limit:
                print(f"  ... {len(lines) - limit} more (use --verbose)")


class Importer:
    def __init__(self, conn, csv_dir, film_credits, report):
        self.db, self.dir, self.film_credits, self.r = conn, csv_dir, film_credits, report
        self.schema_changes = []

    # ---------------------------------------------------------------- loading
    def load(self, name):
        path = os.path.join(self.dir, name)
        if not os.path.exists(path):
            sys.exit(f"missing {path}")
        with open(path, newline="", encoding="utf-8") as fh:
            return list(csv.DictReader(fh))

    def q(self, sql, *args):
        return self.db.execute(sql, args)

    def one(self, sql, *args):
        row = self.db.execute(sql, args).fetchone()
        return row[0] if row else None

    # ---------------------------------------------------------------- schema
    def columns(self, table):
        return {r[1] for r in self.q(f"PRAGMA table_info({table})")}

    def add_column(self, table, ddl):
        col = ddl.split()[0]
        if col not in self.columns(table):
            self.q(f"ALTER TABLE {table} ADD COLUMN {ddl}")
            self.schema_changes.append(f"{table}.{col}")

    def create(self, name, ddl):
        if not self.one("SELECT 1 FROM sqlite_master WHERE type IN ('table','index') AND name = ?", name):
            self.q(ddl)
            self.schema_changes.append(name)

    def ensure_schema(self):
        self.add_column("Person", "IMDbID TEXT")
        self.add_column("Person", "BirthYear INTEGER CHECK (BirthYear IS NULL OR BirthDate IS NULL)")
        self.add_column("Person", "DeathYear INTEGER CHECK (DeathYear IS NULL OR DeathDate IS NULL)")
        self.create("UX_Person_IMDbID", "CREATE UNIQUE INDEX UX_Person_IMDbID ON Person(IMDbID)")
        self.add_column("Movie", "IMDbVotes INTEGER")
        self.create("UX_Movie_IMDbID", "CREATE UNIQUE INDEX UX_Movie_IMDbID ON Movie(IMDbID)")
        self.add_column("Role", "IsVoice INTEGER CHECK (IsVoice IN (0, 1))")
        self.create("SeriesFormat", """CREATE TABLE SeriesFormat (
  SeriesFormatID INTEGER PRIMARY KEY,
  FormatName     TEXT NOT NULL UNIQUE
)""")
        self.create("Series", """CREATE TABLE Series (   -- a TV show, miniseries or standalone special
  SeriesID       INTEGER PRIMARY KEY,
  Title          TEXT    NOT NULL,
  IMDbID         TEXT    NOT NULL UNIQUE,
  SeriesFormatID INTEGER REFERENCES SeriesFormat(SeriesFormatID),
  StartYear      INTEGER,
  EndYear        INTEGER,                                  -- NULL = still running or not published
  PhaseID        INTEGER REFERENCES Phase(PhaseID),        -- only for specials without seasons; see Season
  IMDBRating     REAL,
  IMDbVotes      INTEGER
)""")
        self.create("Season", """CREATE TABLE Season (   -- phase is per season: a show can span phases
  SeriesID     INTEGER NOT NULL REFERENCES Series(SeriesID),
  SeasonNumber INTEGER NOT NULL,
  PhaseID      INTEGER REFERENCES Phase(PhaseID),
  PRIMARY KEY (SeriesID, SeasonNumber)
)""")
        self.create("Episode", """CREATE TABLE Episode (
  EpisodeID      INTEGER PRIMARY KEY,
  IMDbID         TEXT    NOT NULL UNIQUE,
  SeriesID       INTEGER NOT NULL REFERENCES Series(SeriesID),
  SeasonNumber   INTEGER,                                  -- NULL when IMDb lists no season
  EpisodeNumber  INTEGER,
  Title          TEXT,                                     -- NULL for IMDb placeholders like 'Episode #1.1'
  ReleaseYear    INTEGER,                                  -- IMDb gives only the year
  RuntimeMinutes INTEGER,
  IMDBRating     REAL,
  IMDbVotes      INTEGER,
  FOREIGN KEY (SeriesID, SeasonNumber) REFERENCES Season(SeriesID, SeasonNumber)
)""")
        self.create("SeriesRole", """CREATE TABLE SeriesRole (   -- cast billed on the series itself
  CharacterID INTEGER NOT NULL REFERENCES Character(CharacterID),
  PersonID    INTEGER NOT NULL REFERENCES Person(PersonID),
  SeriesID    INTEGER NOT NULL REFERENCES Series(SeriesID),
  IsVoice     INTEGER CHECK (IsVoice IN (0, 1)),
  PRIMARY KEY (CharacterID, PersonID, SeriesID)
)""")
        self.create("EpisodeRole", """CREATE TABLE EpisodeRole (
  CharacterID INTEGER NOT NULL REFERENCES Character(CharacterID),
  PersonID    INTEGER NOT NULL REFERENCES Person(PersonID),
  EpisodeID   INTEGER NOT NULL REFERENCES Episode(EpisodeID),
  IsVoice     INTEGER CHECK (IsVoice IN (0, 1)),
  PRIMARY KEY (CharacterID, PersonID, EpisodeID)
)""")
        self.create("SeriesCrew", """CREATE TABLE SeriesCrew (
  SeriesID   INTEGER NOT NULL REFERENCES Series(SeriesID),
  PersonID   INTEGER NOT NULL REFERENCES Person(PersonID),
  CrewRoleID INTEGER NOT NULL REFERENCES CrewRole(CrewRoleID),
  PRIMARY KEY (SeriesID, PersonID, CrewRoleID)
)""")
        self.create("EpisodeCrew", """CREATE TABLE EpisodeCrew (
  EpisodeID  INTEGER NOT NULL REFERENCES Episode(EpisodeID),
  PersonID   INTEGER NOT NULL REFERENCES Person(PersonID),
  CrewRoleID INTEGER NOT NULL REFERENCES CrewRole(CrewRoleID),
  PRIMARY KEY (EpisodeID, PersonID, CrewRoleID)
)""")
        self.create("Profession", """CREATE TABLE Profession (
  ProfessionID   INTEGER PRIMARY KEY,
  ProfessionName TEXT NOT NULL UNIQUE
)""")
        self.create("PersonProfession", """CREATE TABLE PersonProfession (
  PersonID     INTEGER NOT NULL REFERENCES Person(PersonID),
  ProfessionID INTEGER NOT NULL REFERENCES Profession(ProfessionID),
  PRIMARY KEY (PersonID, ProfessionID)
)""")
        for code in sorted(SERIES_FORMATS):
            self.q("INSERT OR IGNORE INTO SeriesFormat (FormatName) VALUES (?)", SERIES_FORMATS[code])
        for name in NEW_CREW_ROLES:
            self.q("INSERT OR IGNORE INTO CrewRole (CrewRoleName) VALUES (?)", name)
        self.crew_role = {n: i for i, n in self.q("SELECT CrewRoleID, CrewRoleName FROM CrewRole")}
        self.format_id = {n: i for i, n in self.q("SELECT SeriesFormatID, FormatName FROM SeriesFormat")}
        self.phases = {r[0] for r in self.q("SELECT PhaseID FROM Phase")}

    # ---------------------------------------------------------------- data
    def read_csvs(self):
        self.series_rows = self.load("series.csv")
        self.episode_rows = self.load("episodes.csv")
        self.film_rows = self.load("films.csv")
        self.principals = self.load("principals.csv")
        self.crew_rows = {r["tconst"]: r for r in self.load("crew.csv")}
        self.ratings = {r["tconst"]: r for r in self.load("ratings.csv")}
        self.people = {r["nconst"]: r for r in self.load("people.csv")}
        self.imdb_name_count = defaultdict(int)
        for r in self.people.values():
            self.imdb_name_count[key(r["primaryName"])] += 1
        self.principals.sort(key=lambda r: (r["tconst"], as_int(r["ordering"]) or 0))
        self.by_title = defaultdict(list)
        for p in self.principals:
            self.by_title[p["tconst"]].append(p)
        self.movie_by_tconst = {t: m for m, t in self.q("SELECT MovieID, IMDbID FROM Movie WHERE IMDbID IS NOT NULL")}

    def iter_cast(self, tconst, count=False):
        """Yield (nconst, [(name, is_voice)], principal) for actor credits, skipping archive and junk."""
        tally = self.r.count if count else (lambda *_: None)
        for p in self.by_title.get(tconst, []):
            if p["category"] in SKIP_CATEGORIES:
                tally(f"principals skipped: category {p['category']}")
                continue
            if p["category"] not in ("actor", "actress"):
                continue
            chars = []
            for raw in parse_characters(p["characters"]):
                name, voice, archive = clean_character(raw)
                if archive:
                    tally("character strings skipped: archive footage")
                elif name is None:
                    tally("character strings skipped: junk (Self, Narrator, ...)")
                else:
                    chars.append((name, voice))
            if not parse_characters(p["characters"]):
                tally("actor credits with no character listed (skipped)")
            yield p["nconst"], chars, p

    # ---------------------------------------------------------------- people
    def load_people(self):
        self.person = {}
        self.person_by_key = defaultdict(set)
        self.person_by_imdb = {}
        for pid, name, birth, imdb in self.q("SELECT PersonID, PersonName, BirthName, IMDbID FROM Person"):
            self.person[pid] = name
            for n in {name, birth}:
                if n:
                    self.person_by_key[key(n)].add(pid)
            if imdb:
                self.person_by_imdb[imdb] = pid
        self.film_people = defaultdict(set)
        for m, p in self.q("SELECT MovieID, PersonID FROM Role UNION SELECT MovieID, PersonID FROM MovieCrew"):
            self.film_people[m].add(p)
        self.has_role = {r[0] for r in self.q("SELECT DISTINCT PersonID FROM Role")}
        self.crew_kinds = defaultdict(set)
        for p, n in self.q("SELECT mc.PersonID, cr.CrewRoleName FROM MovieCrew mc JOIN CrewRole cr USING (CrewRoleID)"):
            self.crew_kinds[p].add(n)

    def imdb_name(self, nconst):
        return self.people.get(nconst, {}).get("primaryName", "")

    def match_people_from_films(self):
        proposals = defaultdict(set)          # nconst -> {(PersonID, how)}
        for tconst, movie in self.movie_by_tconst.items():
            cands = self.film_people.get(movie, set())
            credited = {p["nconst"] for p in self.by_title.get(tconst, [])}
            c = self.crew_rows.get(tconst, {})
            credited.update(x for x in (c.get("directors", "") + "," + c.get("writers", "")).split(",") if x)
            for n in credited:
                hits = self.person_by_key.get(key(self.imdb_name(n)), set()) & cands
                for pid in hits:
                    proposals[n].add((pid, "film+name"))
        self.nmap = dict(self.person_by_imdb)            # nconst -> PersonID (start with stored ids)
        self.nmap_how = {n: "stored IMDbID" for n in self.nmap}
        claimed = defaultdict(set)
        for n, props in proposals.items():
            for pid, _ in props:
                claimed[pid].add(n)
        self._resolve_proposals(proposals, claimed)

        # character evidence, for actors still unmatched
        role_people = defaultdict(set)
        for c, p, m in self.q("SELECT CharacterID, PersonID, MovieID FROM Role"):
            role_people[(c, m)].add(p)
        mapped_pids = set(self.nmap.values())
        proposals2 = defaultdict(set)
        for tconst, movie in self.movie_by_tconst.items():
            for n, chars, _ in self.iter_cast(tconst):
                if n in self.nmap:
                    continue
                for name, _v in chars:
                    cid, _how = self.resolve_character(name)
                    if not cid:
                        continue
                    pids = {p for p in role_people.get((cid, movie), set()) if p not in mapped_pids}
                    if len(pids) == 1:
                        pid = next(iter(pids))
                        shared = {w for w in words(self.imdb_name(n)) if len(w) >= 3} & \
                                 {w for w in words(self.person[pid]) if len(w) >= 3}
                        if shared:
                            proposals2[n].add((pid, "film+character"))
        claimed2 = defaultdict(set)
        for n, props in proposals2.items():
            for pid, _ in props:
                claimed2[pid].add(n)
        self._resolve_proposals(proposals2, claimed2)

    def _resolve_proposals(self, proposals, claimed):
        mapped_pids = {pid: n for n, pid in self.nmap.items()}
        for n, props in sorted(proposals.items()):
            pids = {p for p, _ in props}
            how = sorted({h for _, h in props})[0]
            if n in self.nmap:
                if pids != {self.nmap[n]}:
                    self.r.add("AMBIGUOUS people (left as stored)",
                               f"{n} {self.imdb_name(n)!r} stored as PersonID {self.nmap[n]} but films suggest {sorted(pids)}")
                continue
            if len(pids) > 1:
                self.r.add("AMBIGUOUS people (not matched)",
                           f"{n} {self.imdb_name(n)!r} fits several people: {[self.person[p] for p in sorted(pids)]}")
                continue
            pid = next(iter(pids))
            if len(claimed[pid]) > 1 or pid in mapped_pids:
                others = sorted(claimed[pid] | ({mapped_pids[pid]} if pid in mapped_pids else set()))
                self.r.add("AMBIGUOUS people (not matched)",
                           f"PersonID {pid} {self.person[pid]!r} claimed by several nconsts: {others}")
                continue
            self.nmap[n] = pid
            self.nmap_how[n] = how
            mapped_pids[pid] = n
            if how == "film+character":
                self.r.add("People matched by film character (check)", f"{n} {self.imdb_name(n)!r} -> {self.person[pid]!r}")

    def profession_fits(self, nconst, pid):
        prof = set(self.people.get(nconst, {}).get("primaryProfession", "").split(","))
        need = []
        if pid in self.has_role:
            need.append({"actor", "actress"})
        kinds = self.crew_kinds.get(pid, set())
        if "Director" in kinds:
            need.append({"director"})
        if "Screenwriter" in kinds:
            need.append({"writer"})
        if "Composer" in kinds:
            need.append({"composer", "music_department", "soundtrack"})
        if "Producer" in kinds:
            need.append({"producer"})
        return not need or any(prof & s for s in need)

    def person_id(self, nconst, create=True):
        """PersonID for an nconst, creating the person if needed; None if unsafe (reported).
        With create=False a person who would be created is not, and 0 is returned instead."""
        if nconst in self.nmap:
            return self.nmap[nconst]
        if nconst in self.unsafe:
            return None
        if nconst not in self.people:
            self.unsafe.add(nconst)
            self.r.add("Unresolved people (no row in people.csv; credits skipped)", nconst)
            return None
        name = self.imdb_name(nconst)
        k = key(name)
        same = self.person_by_key.get(k, set())
        mapped = set(self.nmap.values())
        unmatched = {p for p in same if p not in mapped}
        twins_in_imdb = self.imdb_name_count[k]
        if unmatched:
            pid = next(iter(unmatched))
            if len(unmatched) == 1 and twins_in_imdb == 1 and self.profession_fits(nconst, pid):
                self.nmap[nconst] = pid
                self.nmap_how[nconst] = "name only"
                self.r.add("People matched by name only (check)",
                           f"{nconst} {name!r} -> PersonID {pid} ({self.people[nconst]['primaryProfession']})")
                return pid
            self.unsafe.add(nconst)
            self.r.add("AMBIGUOUS people (credits skipped, no twin created)",
                       f"{nconst} {name!r} vs existing {[self.person[p] for p in sorted(unmatched)]}"
                       f" (IMDb people with this name: {twins_in_imdb})")
            return None
        if not create:
            return 0
        display = name
        if same or self.one("SELECT 1 FROM Person WHERE PersonName = ?", name):
            display = f"{name} ({nconst})"
            self.r.add("New people renamed to keep PersonName unique", f"{nconst} -> {display!r}")
        cur = self.q("INSERT INTO Person (PersonName, IMDbID) VALUES (?, ?)", display, nconst)
        pid = cur.lastrowid
        self.person[pid] = display
        self.person_by_key[k].add(pid)
        self.nmap[nconst] = pid
        self.nmap_how[nconst] = "created"
        self.fill_person(nconst, pid)
        return pid

    def fill_person(self, nconst, pid):
        """Write IMDb facts for a matched/created person; only fills NULLs, reports disagreements."""
        p = self.people.get(nconst)
        if not p:
            return
        self.r.count("Person.IMDbID filled",
                     self.q("UPDATE Person SET IMDbID = ? WHERE PersonID = ? AND IMDbID IS NULL", nconst, pid).rowcount)
        name, bdate, ddate = self.q("SELECT PersonName, BirthDate, DeathDate FROM Person WHERE PersonID = ?", pid).fetchone()
        by, dy = as_int(p["birthYear"]), as_int(p["deathYear"])
        if by:
            if bdate:
                if bdate[:4].isdigit() and int(bdate[:4]) != by:
                    self.r.add("Birth year disagreements (db kept)", f"{name}: db {bdate}, IMDb {by}")
            else:
                self.r.count("Person.BirthYear filled", self.q(
                    "UPDATE Person SET BirthYear = ? WHERE PersonID = ? AND BirthYear IS NULL", by, pid).rowcount)
        if dy:
            if ddate:
                if ddate[:4].isdigit() and int(ddate[:4]) != dy:
                    self.r.add("Death year disagreements (db kept)", f"{name}: db {ddate}, IMDb {dy}")
            else:
                n = self.q("UPDATE Person SET DeathYear = ? WHERE PersonID = ? AND DeathYear IS NULL", dy, pid).rowcount
                self.r.count("Person.DeathYear filled", n)
                if n and self.nmap_how.get(nconst) != "created":
                    self.r.add("Existing people IMDb lists as deceased (DeathYear filled; DeathDate still NULL)",
                               f"{name}: died {dy}")
        elif ddate and self.nmap_how.get(nconst) != "created":
            self.r.add("Death year disagreements (db kept)", f"{name}: db {ddate}, IMDb has no death year")
        for prof in [x for x in p.get("primaryProfession", "").split(",") if x]:
            label = prof.replace("_", " ").title()
            self.q("INSERT OR IGNORE INTO Profession (ProfessionName) VALUES (?)", label)
            pfid = self.one("SELECT ProfessionID FROM Profession WHERE ProfessionName = ?", label)
            self.q("INSERT OR IGNORE INTO PersonProfession (PersonID, ProfessionID) VALUES (?, ?)", pid, pfid)

    # ---------------------------------------------------------------- characters
    def load_characters(self):
        self.char_index = defaultdict(set)
        self.char_name = {}
        self.blocked_keys = set()
        for cid, name, real in self.q("SELECT CharacterID, CharacterName, RealName FROM Character"):
            self.index_character(cid, name, real)
        for alias, target in ALIASES.items():
            cid = self.one("SELECT CharacterID FROM Character WHERE CharacterName = ?", target)
            if cid:
                self.char_index[key(alias)] = {cid}       # curated alias wins over derived keys
            else:
                self.r.add("ALIASES entries whose target is missing", f"{alias} -> {target}")

    def index_character(self, cid, name, real):
        self.char_name[cid] = name
        for k in self.character_keys(name, real):
            self.char_index[k].add(cid)

    @staticmethod
    def character_keys(name, real):
        out = set()
        for i, s in enumerate([name, real]):
            if not s:
                continue
            forms = [s] + split_parts(s)
            for f in list(forms):
                forms += re.findall(r"\(([^)]*)\)", f)
                forms.append(re.sub(r"\([^)]*\)", " ", f))
            for f in forms:
                w = words(f)
                if not w:
                    continue
                out.add("".join(w))
                stripped = list(w)
                while len(stripped) > 2 and stripped[0] in RESOLVE_PREFIXES:
                    stripped = stripped[1:]                # 'Agent Phil Coulson' also answers to 'Phil Coulson'
                out.add("".join(stripped))
                if w[0] == "the" and len(w) > 1:
                    out.add("".join(w[1:]))
                if i == 1 and len(w) >= 3:          # RealName: first/middle + last
                    for x in w[:-1]:
                        out.add(x + w[-1])
        return {k for k in out if k}

    def lookup(self, s):
        hits = self.char_index.get(key(s), set())
        return next(iter(hits)) if len(hits) == 1 else (None if not hits else "AMBIGUOUS")

    def resolve_character(self, name):
        """-> (CharacterID | None | 'AMBIGUOUS', how)."""
        tries = [(name, "name")]
        tries += [(p, "part") for p in split_parts(name) if p != name]
        for f in [name] + split_parts(name):
            tries += [(n, "nickname") for n in nickname_forms(f)]
        for f, _ in list(tries):                           # 'The Vision' -> 'Vision' (else a twin gets created)
            w = words(f)
            if len(w) > 1 and w[0] == "the":
                tries.append((" ".join(w[1:]), "article stripped"))
        for f, _ in list(tries):
            w = words(f)
            while len(w) > 1 and w[0] in RESOLVE_PREFIXES:
                w = w[1:]
                tries.append((" ".join(w), "prefix stripped"))
        ambiguous = False
        for s, how in tries:
            hit = self.lookup(s)
            if hit == "AMBIGUOUS":
                ambiguous = True
            elif hit:
                return hit, how
        return ("AMBIGUOUS" if ambiguous else None), None

    def learn_from_films(self):
        """IMDb character strings on the 38 films -> curated characters, via the curated Role table."""
        roles = defaultdict(set)
        for c, p, m in self.q("SELECT CharacterID, PersonID, MovieID FROM Role"):
            roles[(p, m)].add(c)
        learned = defaultdict(set)
        for tconst, movie in self.movie_by_tconst.items():
            for n, chars, _ in self.iter_cast(tconst):
                pid = self.nmap.get(n)
                if pid is None or not chars:
                    continue
                curated = roles.get((pid, movie), set())
                unresolved, explained = [], set()
                for name, _v in chars:
                    cid, _ = self.resolve_character(name)
                    if cid in curated:
                        explained.add(cid)
                    elif cid and cid != "AMBIGUOUS" and curated:
                        self.r.add("IMDb vs curated film roles (db kept)",
                                   f"{self.person[pid]} in movie {movie}: IMDb {name!r} -> {self.char_name[cid]!r},"
                                   f" curated {[self.char_name[c] for c in sorted(curated)]}")
                    elif not cid:
                        unresolved.append(name)
                left = curated - explained
                if len(unresolved) == 1 and len(left) == 1:
                    learned[key(unresolved[0])].add((next(iter(left)), unresolved[0]))
        for k, vals in learned.items():
            cids = {c for c, _ in vals}
            if len(cids) == 1:
                cid = next(iter(cids))
                self.char_index[k] = {cid}
                self.r.add("Character aliases learned from the films",
                           f"{sorted(v for _, v in vals)[0]!r} -> {self.char_name[cid]!r}")
            else:
                self.r.add("AMBIGUOUS character aliases (not used)",
                           f"{sorted(vals)[0][1]!r} -> {[self.char_name[c] for c in sorted(cids)]}")
                self.char_index.pop(k, None)

    def character_id(self, name, context):
        cid, how = self.resolve_character(name)
        if cid == "AMBIGUOUS":
            self.r.add("AMBIGUOUS characters (credit skipped)", f"{name!r} in {context}")
            return None
        if cid:
            self.r.count(f"character strings matched ({how})")
            if how in ("prefix stripped", "nickname") and cid not in self.created_chars:
                self.r.add("Characters matched after stripping a prefix/nickname (check)",
                           f"{name!r} -> {self.char_name[cid]!r}")
            return cid
        if is_generic(name):
            self.r.count("character strings skipped: generic (Guard #2, Nurse, ...)")
            self.r.add("Generic character strings skipped (sample)", name)
            return None
        parts = [p for p in split_parts(name) if not is_generic(p)]
        if len(parts) >= 2:
            cname, real = parts[-1], parts[0]
        else:
            cname, real = (parts[0] if parts else name), None
        existing = self.one("SELECT CharacterID FROM Character WHERE CharacterName = ?", cname)
        if existing:
            return existing
        cid = self.q("INSERT INTO Character (CharacterName, RealName) VALUES (?, ?)", cname, real).lastrowid
        self.created_chars.add(cid)
        self.index_character(cid, cname, real)
        if real:
            self.r.add("New characters from 'Real / Alias' strings", f"{name!r} -> {cname!r} (RealName {real!r})")
        return cid

    # ---------------------------------------------------------------- films
    def update_films(self):
        for f in self.film_rows:
            movie = self.movie_by_tconst.get(f["tconst"])
            if not movie:
                self.r.add("Films in films.csv not in Movie", f"{f['tconst']} {f['primaryTitle']}")
                continue
            title, rdate, runtime, rating = self.q(
                "SELECT Title, ReleaseDate, RuntimeMinutes, IMDBRating FROM Movie WHERE MovieID = ?", movie).fetchone()
            rt, yr = as_int(f["runtimeMinutes"]), as_int(f["startYear"])
            rr = self.ratings.get(f["tconst"], {})
            score, votes = as_float(rr.get("averageRating")), as_int(rr.get("numVotes"))
            for col, val in (("RuntimeMinutes", rt), ("IMDBRating", score), ("IMDbVotes", votes)):
                if val is not None:
                    n = self.q(f"UPDATE Movie SET {col} = ? WHERE MovieID = ? AND {col} IS NULL", val, movie).rowcount
                    self.r.count(f"Movie.{col} filled", n)
                    if n:
                        self.r.add("Movie values filled", f"{title}: {col} = {val}")
            if key(title) != key(f["primaryTitle"]):
                self.r.add("Film title differences (db kept)", f"{title!r} vs IMDb {f['primaryTitle']!r}")
            if rt and runtime and rt != runtime:
                self.r.add("Film runtime differences (db kept)", f"{title}: db {runtime}, IMDb {rt}")
            if yr and rdate and rdate[:4].isdigit() and int(rdate[:4]) != yr:
                self.r.add("Film year differences (db kept)", f"{title}: db {rdate}, IMDb {yr}")
            if score is not None and rating is not None and abs(score - rating) >= 0.05:
                self.r.add("Film IMDb rating differences (db kept)", f"{title}: db {rating}, IMDb now {score}")

    def film_credits_pass(self):
        """Compare (and with --film-credits, add) cast/crew on the 38 films."""
        cur_roles = {(c, p, m) for c, p, m in self.q("SELECT CharacterID, PersonID, MovieID FROM Role")}
        cur_crew = {r for r in self.q("SELECT MovieID, PersonID, CrewRoleID FROM MovieCrew")}
        for tconst, movie in sorted(self.movie_by_tconst.items(), key=lambda x: x[1]):
            for n, chars, _ in self.iter_cast(tconst, count=self.film_credits):
                pid = self.nmap.get(n)
                if pid is not None and any(m == movie and p == pid for _, p, m in cur_roles):
                    continue                               # curated role(s) exist for this person: keep them
                if not self.film_credits:
                    self.r.count("film cast credits not in Role (add with --film-credits)")
                    continue
                status = self.person_id(n, create=False)
                resolved = self.resolved_chars(chars, f"movie {movie}", n) if status is not None else []
                if not resolved:
                    continue
                pid = status or self.person_id(n)
                for cid, voice in resolved:
                    self.r.count("Role rows added", self.q(
                        "INSERT OR IGNORE INTO Role (CharacterID, PersonID, MovieID, IsVoice) VALUES (?, ?, ?, ?)",
                        cid, pid, movie, voice).rowcount)
            for n, role in self.crew_credits(tconst):
                if role not in FILM_CREW_ROLES:
                    continue
                pid = self.nmap.get(n)
                rid = self.crew_role[role]
                if pid is not None and (movie, pid, rid) in cur_crew:
                    continue
                if not self.film_credits:
                    if role == "Director":
                        self.r.add("Film directors on IMDb missing from MovieCrew (add with --film-credits)",
                                   f"movie {movie}: {self.imdb_name(n)} ({n})")
                    self.r.count("film crew credits not in MovieCrew (add with --film-credits)")
                    continue
                pid = self.person_id(n)
                if pid is not None:
                    self.q("INSERT OR IGNORE INTO MovieCrew (MovieID, PersonID, CrewRoleID) VALUES (?, ?, ?)",
                           movie, pid, rid)

    # ---------------------------------------------------------------- crew classification
    def crew_credits(self, tconst):
        """Yield (nconst, CrewRoleName) for a title: crew.csv directors + classified principals."""
        seen = set()
        c = self.crew_rows.get(tconst, {})
        for n in [x for x in c.get("directors", "").split(",") if x]:
            seen.add((n, "Director"))
        writers_listed = {x for x in c.get("writers", "").split(",") if x}
        for p in self.by_title.get(tconst, []):
            cat, job = p["category"], p["job"].strip().lower()
            if cat in SIMPLE_CREW:
                seen.add((p["nconst"], SIMPLE_CREW[cat]))
            elif cat == "producer":
                if job in ("producer", "", "p.g.a.", "producer (p.g.a.)"):
                    seen.add((p["nconst"], "Producer"))
                elif job in ("executive producer", "executive producer (p.g.a.)"):
                    seen.add((p["nconst"], "Executive Producer"))
                else:
                    self.r.count(f"producer credits skipped (job not producer/executive producer)")
            elif cat == "writer":
                for role in self.writer_roles(job):
                    seen.add((p["nconst"], role))
                writers_listed.discard(p["nconst"])
        if writers_listed:
            self.r.count("crew.csv writers skipped (no job; may be comic creators)", len(writers_listed))
        return sorted(seen)

    def writer_roles(self, job):
        if not job:
            self.r.count("writer credits skipped: no job given")
            return []
        if re.search(r"comic|based on|character|source|inspired|by stan lee", job):
            self.r.count("writer credits skipped: source material")
            return []
        roles = []
        if re.search(r"creat|develop", job):
            roles.append("Creator")
        if re.search(r"teleplay|screenplay|written|^writer|head writer|^writing", job):
            roles.append("Screenwriter")
        if "story" in job:
            roles.append("Story")
        if not roles:
            self.r.add("Writer jobs not classified (skipped)", job)
        return roles

    def resolved_chars(self, chars, context, nconst):
        out = {}
        for name, voice in chars:
            if key(name) == key(self.imdb_name(nconst)):
                self.r.count("character strings skipped: actor's own name (treated as Self)")
                continue
            cid = self.character_id(name, context)
            if cid:
                out[cid] = 1 if (voice or out.get(cid)) else None
        return sorted(out.items())

    # ---------------------------------------------------------------- TV
    def import_tv(self):
        eps_by_series = defaultdict(list)
        for e in self.episode_rows:
            eps_by_series[e["parentTconst"]].append(e)
        series_list = sorted(self.series_rows, key=lambda s: (as_int(s["startYear"]) or 9999, s["tconst"]))
        for s in series_list:
            t = s["tconst"]
            if not t:
                continue
            rr = self.ratings.get(t, {})
            fmt = self.format_id.get(SERIES_FORMATS.get(s["titleType"], ""))
            title = s["primaryTitle"] or s["search_title"]
            self.q("INSERT OR IGNORE INTO Series (Title, IMDbID) VALUES (?, ?)", title, t)
            sid = self.one("SELECT SeriesID FROM Series WHERE IMDbID = ?", t)
            for col, val in (("SeriesFormatID", fmt), ("StartYear", as_int(s["startYear"])),
                             ("EndYear", as_int(s["endYear"])), ("IMDBRating", as_float(rr.get("averageRating"))),
                             ("IMDbVotes", as_int(rr.get("numVotes")))):
                if val is not None:
                    self.r.count(f"Series.{col} filled",
                                 self.q(f"UPDATE Series SET {col} = ? WHERE SeriesID = ? AND {col} IS NULL", val, sid).rowcount)
            eps = sorted(eps_by_series.get(t, []), key=lambda e: (as_int(e["seasonNumber"]) or 0,
                                                                   as_int(e["episodeNumber"]) or 0, e["tconst"]))
            seasons = sorted({as_int(e["seasonNumber"]) for e in eps if as_int(e["seasonNumber"]) is not None})
            for sn in seasons:
                self.q("INSERT OR IGNORE INTO Season (SeriesID, SeasonNumber) VALUES (?, ?)", sid, sn)
                ph = SEASON_PHASES.get((s["search_title"], sn))
                if ph in self.phases:
                    self.r.count("Season.PhaseID filled", self.q(
                        "UPDATE Season SET PhaseID = ? WHERE SeriesID = ? AND SeasonNumber = ? AND PhaseID IS NULL",
                        ph, sid, sn).rowcount)
            if not seasons and s["search_title"] in SPECIAL_PHASES:
                self.r.count("Series.PhaseID filled", self.q(
                    "UPDATE Series SET PhaseID = ? WHERE SeriesID = ? AND PhaseID IS NULL",
                    SPECIAL_PHASES[s["search_title"]], sid).rowcount)
            # credits billed on the series itself
            self.title_credits(t, ("Series", sid))
            for e in eps:
                et = e["tconst"]
                er = self.ratings.get(et, {})
                ep_title = e["primaryTitle"]
                if re.fullmatch(r"Episode #?\d+(\.\d+)?", ep_title or ""):
                    ep_title = None
                self.q("INSERT OR IGNORE INTO Episode (IMDbID, SeriesID) VALUES (?, ?)", et, sid)
                eid = self.one("SELECT EpisodeID FROM Episode WHERE IMDbID = ?", et)
                for col, val in (("SeasonNumber", as_int(e["seasonNumber"])), ("EpisodeNumber", as_int(e["episodeNumber"])),
                                 ("Title", ep_title or None), ("ReleaseYear", as_int(e["startYear"])),
                                 ("RuntimeMinutes", as_int(e["runtimeMinutes"])),
                                 ("IMDBRating", as_float(er.get("averageRating"))), ("IMDbVotes", as_int(er.get("numVotes")))):
                    if val is not None:
                        self.r.count(f"Episode.{col} filled", self.q(
                            f"UPDATE Episode SET {col} = ? WHERE EpisodeID = ? AND {col} IS NULL", val, eid).rowcount)
                self.title_credits(et, ("Episode", eid))

    def title_credits(self, tconst, target):
        kind, tid = target
        for n, chars, _ in self.iter_cast(tconst, count=True):
            if not chars:
                continue
            status = self.person_id(n, create=False)
            resolved = self.resolved_chars(chars, f"{kind} {tconst}", n) if status is not None else []
            if not resolved:
                continue
            pid = status or self.person_id(n)
            for cid, voice in resolved:
                self.q(f"INSERT OR IGNORE INTO {kind}Role (CharacterID, PersonID, {kind}ID, IsVoice) VALUES (?, ?, ?, ?)",
                       cid, pid, tid, voice)
        for n, role in self.crew_credits(tconst):
            pid = self.person_id(n)
            if pid is not None:
                self.q(f"INSERT OR IGNORE INTO {kind}Crew ({kind}ID, PersonID, CrewRoleID) VALUES (?, ?, ?)",
                       tid, pid, self.crew_role[role])

    # ---------------------------------------------------------------- run
    def run(self):
        self.ensure_schema()
        self.read_csvs()
        self.load_people()
        self.load_characters()
        self.created_chars = set()
        self.unsafe = set()
        self.match_people_from_films()
        self.learn_from_films()
        for n in sorted(self.nmap):
            self.fill_person(n, self.nmap[n])
        self.update_films()
        self.film_credits_pass()
        self.import_tv()
        for n in sorted(self.nmap):                        # people matched late (name only) get their facts too
            self.fill_person(n, self.nmap[n])
        hows = defaultdict(int)
        for n, h in self.nmap_how.items():
            hows[h] += 1
        for h, c in sorted(hows.items()):
            self.r.count(f"people: {h}", c)
        # possible duplicate characters among the new ones (same last word as another character)
        by_last = defaultdict(set)
        for cid, name in self.char_name.items():
            w = words(name)
            if w and len(w[-1]) >= 4 and not is_generic(name):
                by_last[w[-1]].add(cid)
        for last, cids in sorted(by_last.items()):
            if len(cids) > 1 and cids & self.created_chars:
                self.r.add("Possible duplicate characters (same surname; review)",
                           ", ".join(repr(self.char_name[c]) for c in sorted(cids)))


def table_counts(conn):
    names = [r[0] for r in conn.execute(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")]
    return {n: conn.execute(f'SELECT COUNT(*) FROM "{n}"').fetchone()[0] for n in names}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[1])
    ap.add_argument("db", nargs="?", default="marvel.db")
    ap.add_argument("csv_dir", nargs="?", default="mcu_imdb_extract")
    ap.add_argument("--film-credits", action="store_true",
                    help="also add IMDb cast/crew of the 38 films that the curated Role/MovieCrew tables lack")
    ap.add_argument("--dry-run", action="store_true", help="run everything, print the report, then roll back")
    ap.add_argument("--verbose", action="store_true", help="print every report line")
    args = ap.parse_args(argv)
    if not os.path.exists(args.db):
        sys.exit(f"no database at {args.db}")

    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(errors="replace")
    conn = sqlite3.connect(args.db, isolation_level=None)
    conn.execute("PRAGMA foreign_keys = ON")
    report = Report(args.verbose)
    before = table_counts(conn)
    conn.execute("BEGIN")
    try:
        imp = Importer(conn, args.csv_dir, args.film_credits, report)
        imp.run()
        violations = conn.execute("PRAGMA foreign_key_check").fetchall()
        after = table_counts(conn)
    except BaseException:
        conn.execute("ROLLBACK")
        raise

    print("Schema changes:", ", ".join(imp.schema_changes) or "none")
    print("\nRows added per table:")
    added = {t: after[t] - before.get(t, 0) for t in after}
    for t in sorted(after):
        if added[t]:
            print(f"  {t:18} +{added[t]:<6} (now {after[t]})")
    if not any(added.values()):
        print("  none")
    print("\nCounters:")
    for k, v in sorted(report.counters.items()):
        if v:
            print(f"  {k}: {v}")
    report.dump()
    print(f"\nPRAGMA foreign_key_check: {'OK (no violations)' if not violations else violations[:20]}")
    if violations:
        conn.execute("ROLLBACK")
        print("Rolled back because of foreign-key violations.")
        return 1
    if args.dry_run:
        conn.execute("ROLLBACK")
        print("Dry run: rolled back.")
    else:
        conn.execute("COMMIT")
        print("Committed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

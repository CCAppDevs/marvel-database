"""PROTOTYPE ONLY: export a slice of marvel.db to data.js for the theme prototype."""
import json, sqlite3, pathlib
here = pathlib.Path(__file__).parent
c = sqlite3.connect(here.parent.parent / "marvel.db")
c.row_factory = sqlite3.Row
q = lambda s, *a: [dict(r) for r in c.execute(s, a)]
one = lambda s, *a: (q(s, *a) or [None])[0]

def person(pid):
    p = one("select * from Person where PersonID=?", pid)
    p["professions"] = [r["ProfessionName"] for r in q("select ProfessionName from PersonProfession join Profession using(ProfessionID) where PersonID=? order by ProfessionName", pid)]
    p["cast"] = (
        q("""select 'movie' kind, m.MovieID id, m.Title title, substr(m.ReleaseDate,1,4) year, ch.CharacterID characterId, ch.CharacterName character, r.IsVoice isVoice
             from Role r join Movie m using(MovieID) join Character ch using(CharacterID) where r.PersonID=?""", pid)
        + q("""select 'series' kind, s.SeriesID id, s.Title title, s.StartYear year, ch.CharacterID characterId, ch.CharacterName character, r.IsVoice isVoice
             from SeriesRole r join Series s using(SeriesID) join Character ch using(CharacterID) where r.PersonID=?""", pid)
        + q("""select 'episode' kind, e.EpisodeID id, s.Title || ' S' || e.SeasonNumber || 'E' || e.EpisodeNumber || coalesce(': ' || e.Title,'') title, e.ReleaseYear year,
                  ch.CharacterID characterId, ch.CharacterName character, r.IsVoice isVoice
             from EpisodeRole r join Episode e using(EpisodeID) join Series s using(SeriesID) join Character ch using(CharacterID) where r.PersonID=?""", pid))
    p["crew"] = (
        q("""select 'movie' kind, m.MovieID id, m.Title title, substr(m.ReleaseDate,1,4) year, cr.CrewRoleName role
             from MovieCrew x join Movie m using(MovieID) join CrewRole cr using(CrewRoleID) where x.PersonID=?""", pid)
        + q("""select 'series' kind, s.SeriesID id, s.Title title, s.StartYear year, cr.CrewRoleName role
             from SeriesCrew x join Series s using(SeriesID) join CrewRole cr using(CrewRoleID) where x.PersonID=?""", pid))
    for l in (p["cast"], p["crew"]):
        l.sort(key=lambda r: str(r["year"] or ""))
    return p

def character(cid):
    ch = one("""select c.*, s.SpeciesName species, exists(select 1 from Hero h where h.CharacterID=c.CharacterID) isHero
                from Character c left join Species s using(SpeciesID) where CharacterID=?""", cid)
    ch["teams"] = [r["TeamName"] for r in q("select TeamName from CharacterTeam join Team using(TeamID) where CharacterID=?", cid)]
    ch["portrayals"] = q("""select p.PersonID personId, p.PersonName person, m.MovieID id, m.Title title, substr(m.ReleaseDate,1,4) year, r.IsVoice isVoice, 'movie' kind
                            from Role r join Person p using(PersonID) join Movie m using(MovieID) where r.CharacterID=? order by m.ReleaseDate""", cid)
    ch["seriesPortrayals"] = q("""select p.PersonID personId, p.PersonName person, s.SeriesID id, s.Title title, s.StartYear year, 'series' kind
                            from SeriesRole r join Person p using(PersonID) join Series s using(SeriesID) where r.CharacterID=?""", cid)
    ch["deaths"] = q("""select m.MovieID movieId, m.Title movie, dm.MannerName manner, d.Cause cause, k.CharacterName killedBy
                        from Death d join Movie m using(MovieID) left join DeathManner dm using(DeathMannerID)
                        left join Character k on k.CharacterID=d.KilledByCharacterID where d.CharacterID=?""", cid)
    ch["resurrections"] = q("select m.MovieID movieId, m.Title movie from Resurrection join Movie m using(MovieID) where CharacterID=?", cid)
    return ch

def movie(mid):
    m = one("""select m.*, p.PhaseName phase, p.Saga saga, d.DistributorName distributor
               from Movie m join Phase p using(PhaseID) left join Distributor d using(DistributorID) where MovieID=?""", mid)
    m["stones"] = [r["StoneName"] for r in q("select StoneName from MovieStone join Stone using(StoneID) where MovieID=?", mid)]
    m["cast"] = q("""select p.PersonID personId, p.PersonName person, c.CharacterID characterId, c.CharacterName character, r.IsVoice isVoice
                     from Role r join Person p using(PersonID) join Character c using(CharacterID) where MovieID=? order by r.rowid""", mid)
    m["crew"] = q("""select p.PersonID personId, p.PersonName person, cr.CrewRoleName role
                     from MovieCrew x join Person p using(PersonID) join CrewRole cr using(CrewRoleID) where MovieID=? order by cr.CrewRoleID""", mid)
    return m

def episode(eid):
    e = one("""select e.*, s.Title seriesTitle, s.StartYear seriesStart, s.EndYear seriesEnd, ph.PhaseName phase
               from Episode e join Series s using(SeriesID) left join Season se using(SeriesID, SeasonNumber) left join Phase ph on ph.PhaseID=se.PhaseID
               where EpisodeID=?""", eid)
    e["cast"] = q("""select p.PersonID personId, p.PersonName person, c.CharacterID characterId, c.CharacterName character, r.IsVoice isVoice
                     from EpisodeRole r join Person p using(PersonID) join Character c using(CharacterID) where EpisodeID=?""", eid)
    e["crew"] = q("""select p.PersonID personId, p.PersonName person, cr.CrewRoleName role
                     from EpisodeCrew x join Person p using(PersonID) join CrewRole cr using(CrewRoleID) where EpisodeID=? order by cr.CrewRoleID""", eid)
    e["seasonEpisodes"] = q("select EpisodeID id, EpisodeNumber num, Title title from Episode where SeriesID=? and SeasonNumber=? order by EpisodeNumber", e["SeriesID"], e["SeasonNumber"])
    return e

data = {
    "people": {pid: person(pid) for pid in (1, 37)},
    "characters": {cid: character(cid) for cid in (1,)},
    "movies": {mid: movie(mid) for mid in (10,)},
    "episodes": {eid: episode(eid) for eid in (1,)},
    "personIndex": q("""select p.PersonID id, p.PersonName name, p.BirthDate born, p.BirthYear bornYear,
        (select count(*) from Role where PersonID=p.PersonID)+(select count(*) from SeriesRole where PersonID=p.PersonID)+(select count(*) from EpisodeRole where PersonID=p.PersonID) castCount,
        (select count(*) from MovieCrew where PersonID=p.PersonID)+(select count(*) from SeriesCrew where PersonID=p.PersonID)+(select count(*) from EpisodeCrew where PersonID=p.PersonID) crewCount
        from Person p order by castCount+crewCount desc"""),
    "characterIndex": q("select CharacterID id, CharacterName name, RealName realName from Character order by CharacterName"),
}
(here / "data.js").write_text("// PROTOTYPE: generated by export_data.py\nwindow.DATA = " + json.dumps(data, ensure_ascii=False) + ";\n", encoding="utf-8")
print({k: (len(v) if isinstance(v, (list, dict)) else v) for k, v in data.items()}, (here / "data.js").stat().st_size, "bytes")
print("ep1 cast", len(data["episodes"][1]["cast"]), "favreau cast/crew", len(data["people"][37]["cast"]), len(data["people"][37]["crew"]), "rdj", len(data["people"][1]["cast"]), len(data["people"][1]["crew"]))

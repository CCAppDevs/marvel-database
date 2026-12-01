// PROTOTYPE, throw away. Variant C: Marvel-inspired (style only; no official logos or marks).
// Layout = sidebar + red header band + tabs + dense sortable tables; editing = a separate edit page (?mode=edit)
// whose changes are staged and applied together on Save.
(function () {
  const { esc, img, picker, money, fmtDate, kindLabel, titleLink, personLink, charLink } = P;
  const PAL = {
    person: { bg: "#E9E9EA", accent: "#5E5E66", fg: "#151515", font: "'Barlow Condensed', sans-serif" },
    poster: { bg: "#151515", accent: "#E62429", fg: "#ffffff", font: "'Barlow Condensed', sans-serif" },
    still: { bg: "#5E5E66", accent: "#E9E9EA", fg: "#ffffff", font: "'Barlow Condensed', sans-serif" },
  };
  const css = `
  html[data-variant=C] body { margin: 0; background: #fff; color: #151515; font: 16px/1.5 Barlow, "Helvetica Neue", sans-serif; }
  html[data-variant=C] a { color: inherit; } html[data-variant=C] a:hover { color: #E62429; }
  html[data-variant=C] :focus-visible { outline: 2px solid #E62429; outline-offset: 2px; }
  .mc { display: grid; grid-template-columns: 240px 1fr; min-height: 100vh; }
  .mc-side { background: #151515; color: #fff; padding: 0 0 20px; position: sticky; top: 0; height: 100vh; box-sizing: border-box; }
  .mc-mark { display: block; background: #E62429; color: #fff; font: 900 30px/1 "Barlow Condensed", sans-serif; letter-spacing: -.01em; padding: 14px 18px 12px; text-decoration: none; }
  .mc-side nav a { display: block; padding: 10px 18px; font: 700 18px/1.1 "Barlow Condensed", sans-serif; text-decoration: none; border-left: 4px solid transparent; }
  .mc-side nav a.on { border-left-color: #E62429; background: #232327; }
  .mc-side .pk { margin: 16px 14px; } .mc-side .pk-input { width: 100%; box-sizing: border-box; font: inherit; padding: 8px 10px; border: 0; background: #2b2b30; color: #fff; }
  .mc-side .hint { color: #9a9aa2; font-size: 13px; margin: -8px 16px 0; }
  .band { background: #E62429; color: #fff; padding: 26px 40px 22px; clip-path: polygon(0 0, 100% 0, 100% calc(100% - 26px), calc(100% - 26px) 100%, 0 100%); }
  .band .crumb { font: 600 15px Barlow, sans-serif; opacity: .9; } .band .crumb a { color: #fff; }
  .band h1 { font: 900 clamp(44px, 6vw, 80px)/.92 "Barlow Condensed", sans-serif; letter-spacing: -.01em; margin: 6px 0 4px; }
  .band .sub { font-size: 17px; opacity: .95; }
  .bar { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #151515; margin: 18px 40px 0; }
  .tabs { display: flex; gap: 0; } .tabs button { font: 700 18px "Barlow Condensed", sans-serif; background: none; border: 0; padding: 10px 18px; cursor: pointer; color: #5E5E66; border-bottom: 4px solid transparent; margin-bottom: -2px; }
  .tabs button[aria-selected=true] { color: #151515; border-bottom-color: #E62429; }
  .tabs button small { font: 500 13px Barlow; margin-left: 4px; }
  .btn { font: 700 16px "Barlow Condensed", sans-serif; letter-spacing: .02em; background: #151515; color: #fff; border: 0; padding: 9px 20px; cursor: pointer; margin-bottom: 8px; text-decoration: none; display: inline-block; }
  .btn.red { background: #E62429; } .btn.line { background: #fff; color: #151515; box-shadow: inset 0 0 0 2px #151515; }
  .content { padding: 24px 40px 120px; max-width: 1100px; }
  .ov { display: grid; grid-template-columns: 220px 1fr; gap: 32px; } .ov img { width: 100%; display: block; }
  .ov.wide { grid-template-columns: 360px 1fr; }
  dl.kv { display: grid; grid-template-columns: 170px 1fr; margin: 0; border-top: 1px solid #d6d6d9; }
  dl.kv dt, dl.kv dd { padding: 8px 0; border-bottom: 1px solid #d6d6d9; margin: 0; } dl.kv dt { color: #5E5E66; font-weight: 600; }
  .desc { font-size: 19px; line-height: 1.55; max-width: 62ch; margin: 0 0 18px; }
  table.dt { width: 100%; border-collapse: collapse; font-size: 15px; }
  table.dt th { text-align: left; font: 700 15px "Barlow Condensed", sans-serif; letter-spacing: .02em; background: #E9E9EA; padding: 8px 10px; cursor: pointer; user-select: none; white-space: nowrap; }
  table.dt th[aria-sort=ascending]::after { content: " ▲"; color: #E62429; } table.dt th[aria-sort=descending]::after { content: " ▼"; color: #E62429; }
  table.dt td { padding: 7px 10px; border-bottom: 1px solid #e3e3e6; vertical-align: middle; } table.dt tr:hover td { background: #fafafa; }
  table.dt td.n { font-variant-numeric: tabular-nums; } table.dt img { width: 34px; display: block; }
  table.dt tr.new td { background: #fff1f1; } table.dt tr.gone td { text-decoration: line-through; color: #9a9aa2; }
  .stat { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 0; border: 2px solid #151515; margin-top: 18px; }
  .stat div { padding: 12px 14px; border-right: 1px solid #d6d6d9; } .stat b { display: block; font: 800 30px/1 "Barlow Condensed", sans-serif; } .stat span { color: #5E5E66; font-size: 14px; }
  .chip { display: inline-block; background: #151515; color: #fff; font: 600 14px Barlow; padding: 2px 10px; margin: 0 6px 6px 0; }
  .pager { display: flex; gap: 10px; align-items: center; margin-top: 14px; }
  /* edit page */
  .form { display: grid; grid-template-columns: 1fr 1fr; gap: 14px 28px; margin-bottom: 30px; }
  .form label { display: block; } .form label > span { display: block; font: 700 15px "Barlow Condensed", sans-serif; color: #5E5E66; margin-bottom: 3px; }
  .form input, .form textarea, .addrow .pk-input { width: 100%; box-sizing: border-box; font: inherit; padding: 8px 10px; border: 2px solid #c9c9cd; background: #fff; }
  .form input:focus, .form textarea:focus { border-color: #151515; outline: none; } .form label:has(textarea) { grid-column: span 2; }
  .addrow { display: grid; grid-template-columns: 1fr 1fr auto auto; gap: 10px; align-items: center; background: #E9E9EA; padding: 12px; margin-top: 12px; }
  .sticky { position: sticky; bottom: 0; background: #fff; border-top: 2px solid #151515; padding: 12px 40px; display: flex; gap: 10px; align-items: center; z-index: 5; }
  .sticky .btn { margin: 0; } .sticky span { color: #5E5E66; margin-left: auto; }
  .pk-list { background: #fff; border: 2px solid #151515; color: #151515; } .pk-opt.on, .pk-opt:hover { background: #E9E9EA; }
  .err { color: #E62429; font-weight: 600; }
  h2.sec { font: 800 26px "Barlow Condensed", sans-serif; margin: 28px 0 10px; }
  @media (max-width: 860px) { .mc { grid-template-columns: 1fr; } .mc-side { position: static; height: auto; } .ov, .ov.wide, .form { grid-template-columns: 1fr; } .band, .content, .sticky { padding-left: 18px; padding-right: 18px; } .bar { margin: 18px 18px 0; } }
  `;
  document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);

  // tab + sort state survive re-renders within the variant
  const S = { tab: {}, sort: {}, stage: null };
  const tabOf = (r, def) => S.tab[r.page + r.id] || def;

  function shell(r, inner) {
    const on = (p) => (r.page === p ? " on" : "");
    return `<div class="mc"><aside class="mc-side"><a class="mc-mark" data-nav href="${P.href({ page: "browse", mode: "view" })}">MCU DATABASE</a>
      ${picker("person", "Jump to a person…")}<p class="hint">Global search covers people here; the real site searches every type.</p>
      <nav>${P.link("movie", 10, "Movies", on("movie"))}${P.link("episode", 1, "Series & episodes", on("episode"))}${P.link("browse", 0, "People", on("browse") + on("person"))}${P.link("character", 1, "Characters", on("character"))}</nav></aside>
      <div>${inner}</div></div>`;
  }
  const band = (crumb, title, sub) => `<header class="band"><div class="crumb">${crumb}</div><h1>${esc(title)}</h1>${sub ? `<div class="sub">${sub}</div>` : ""}</header>`;
  function tabsBar(r, tabs, current, editable = true) {
    return `<div class="bar"><div class="tabs" role="tablist">${tabs.map(([k, l, n]) => `<button role="tab" data-tab="${k}" aria-selected="${k === current}">${l}${n != null ? `<small>${n}</small>` : ""}</button>`).join("")}</div>
      ${editable ? `<a class="btn red" data-nav href="${P.href({ mode: "edit" })}">Edit ${r.page}</a>` : ""}</div>`;
  }
  // Sortable table: cols = [{h, k, num}], rows = objects with raw values on k and html on k+"_h".
  function table(id, cols, rows, extra = () => "") {
    const st = S.sort[id];
    if (st) { const c = cols[st.col]; rows = [...rows].sort((a, b) => { const x = a[c.k] ?? "", y = b[c.k] ?? ""; return (c.num ? x - y : String(x).localeCompare(String(y))) * st.dir; }); }
    return `<table class="dt" data-table="${id}"><thead><tr>${cols.map((c, i) => `<th data-col="${i}"${st && st.col === i ? ` aria-sort="${st.dir > 0 ? "ascending" : "descending"}"` : ""}>${c.h}</th>`).join("")}</tr></thead>
      <tbody>${rows.map((r) => `<tr class="${extra(r)}">${cols.map((c) => `<td class="${c.num ? "n" : ""}">${r[c.k + "_h"] ?? esc(r[c.k] ?? "—")}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  }
  const kv = (pairs) => `<dl class="kv">${pairs.filter(([, v]) => v != null && v !== "").map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>`;

  function person(r, p) {
    const t = tabOf(r, "overview");
    const cast = p.cast.map((c) => ({ ...c, title_h: titleLink(c.kind, c.id, c.title), character_h: charLink(c.characterId, c.character) + (c.isVoice ? " (voice)" : ""), type: kindLabel[c.kind] }));
    const crew = p.crew.map((c) => ({ ...c, title_h: titleLink(c.kind, c.id, c.title), type: kindLabel[c.kind] }));
    const body = t === "overview"
      ? `<div class="ov">${img(p.PersonName, "portrait", PAL.person)}<div>${kv([["Birth name", esc(p.BirthName)], ["Born", esc(fmtDate(p.BirthDate) || p.BirthYear)], ["Birthplace", esc(p.BirthPlace)], ["Died", esc(fmtDate(p.DeathDate) || p.DeathYear)], ["Professions", p.professions.map((x) => `<span class="chip">${esc(x)}</span>`).join("")], ["IMDb ID", esc(p.IMDbID)]])}
         <div class="stat"><div><b>${p.cast.length}</b><span>cast credits</span></div><div><b>${p.crew.length}</b><span>crew credits</span></div><div><b>${new Set(p.cast.map((c) => c.characterId)).size}</b><span>characters played</span></div></div></div></div>`
      : t === "cast" ? table("pcast", [{ h: "Year", k: "year", num: 1 }, { h: "Title", k: "title" }, { h: "Type", k: "type" }, { h: "Character", k: "character" }], cast)
      : table("pcrew", [{ h: "Year", k: "year", num: 1 }, { h: "Title", k: "title" }, { h: "Type", k: "type" }, { h: "Role", k: "role" }], crew);
    return shell(r, `${band(`${P.link("browse", 0, "People")} / ${p.cast.length && p.crew.length ? "Cast and crew" : p.crew.length ? "Crew" : "Cast"}`, p.PersonName, esc(p.professions.join(", ")))}
      ${tabsBar(r, [["overview", "Overview"], ["cast", "Cast credits", p.cast.length], ["crew", "Crew credits", p.crew.length]], t)}<div class="content">${body}</div>`);
  }
  function character(r, c) {
    const t = tabOf(r, "overview");
    const all = c.portrayals.concat(c.seriesPortrayals).map((x) => ({ ...x, title_h: titleLink(x.kind, x.id, x.title), person_h: personLink(x.personId, x.person) + (x.isVoice ? " (voice)" : ""), type: kindLabel[x.kind] }));
    const body = t === "overview"
      ? `<div class="ov">${img(c.CharacterName, "portrait", PAL.person)}<div><p class="desc">${esc(c.Description || "No description yet.")}</p>${kv([["Real name", esc(c.RealName)], ["Species", esc(c.species)], ["Hero", c.isHero ? "Yes" : "No"], ["Teams", c.teams.map((x) => `<span class="chip">${esc(x)}</span>`).join("")]])}</div></div>`
      : t === "appear" ? table("capp", [{ h: "Year", k: "year", num: 1 }, { h: "Title", k: "title" }, { h: "Type", k: "type" }, { h: "Played by", k: "person" }], all)
      : table("cdeath", [{ h: "Event", k: "ev" }, { h: "Movie", k: "movie" }, { h: "Manner", k: "manner" }, { h: "Cause", k: "cause" }, { h: "Killed by", k: "killedBy" }],
          c.deaths.map((d) => ({ ...d, ev: "Death" })).concat(c.resurrections.map((x) => ({ ...x, ev: "Resurrection" }))));
    return shell(r, `${band(`${P.link("character", 1, "Characters")} / ${c.isHero ? "Hero" : "Character"}`, c.CharacterName, esc(c.RealName || ""))}
      ${tabsBar(r, [["overview", "Overview"], ["appear", "Appearances", all.length], ["fate", "Deaths and returns", c.deaths.length + c.resurrections.length]], t)}<div class="content">${body}</div>`);
  }
  function castTable(id, rec, stage) {
    const rows = rec.cast.map((c, i) => ({ ...c, i, face_h: img(c.person, "portrait", PAL.person), person_h: personLink(c.personId, c.person), character_h: charLink(c.characterId, c.character), voice: c.isVoice ? "Voice" : "",
      act_h: stage ? `<label><input type="checkbox" data-rm="${i}"${stage.removes.has(i) ? " checked" : ""}> Remove</label>` : "" }))
      .concat(stage ? stage.adds.map((a, j) => ({ ...a, face_h: img(a.person, "portrait", PAL.person), voice: a.isVoice ? "Voice" : "", staged: true, act_h: `<button class="btn line" style="margin:0;padding:3px 10px" data-unadd="${j}">Undo</button>` })) : []);
    const cols = [{ h: "", k: "face" }, { h: "Person", k: "person" }, { h: "Character", k: "character" }, { h: "", k: "voice" }];
    if (stage) cols.push({ h: "", k: "act" });
    return table(id, cols, rows, (x) => (x.staged || x.isNew ? "new" : stage && stage.removes.has(x.i) ? "gone" : ""));
  }
  function movie(r, m) {
    const t = tabOf(r, "overview");
    const body = t === "overview"
      ? `<div class="ov">${img(m.Title, "poster", PAL.poster)}<div>${kv([["Released", esc(fmtDate(m.ReleaseDate))], ["Runtime", m.RuntimeMinutes ? m.RuntimeMinutes + " min" : null], ["Rated", esc(m.MPAARating)], ["Phase", esc(`${m.phase}, ${m.saga}`)], ["Story year", m.UniverseYear], ["Distributor", esc(m.distributor)], ["Infinity Stones", m.stones.map((s) => `<span class="chip">${esc(s)}</span>`).join("") || "None"], ["IMDb", `${m.IMDBRating} (${(m.IMDbVotes || 0).toLocaleString()} votes)`]])}</div></div>`
      : t === "cast" ? castTable("mcast", m)
      : t === "crew" ? table("mcrew", [{ h: "Role", k: "role" }, { h: "Person", k: "person" }], m.crew.map((c) => ({ ...c, person_h: personLink(c.personId, c.person) })))
      : `<div class="stat"><div><b>${money(m.WorldwideGrossUSD)}</b><span>Worldwide gross</span></div><div><b>${money(m.DomesticGrossUSD)}</b><span>Domestic gross</span></div><div><b>${money(m.OpeningWeekendDomesticUSD)}</b><span>Opening weekend</span></div><div><b>${money(m.BudgetMaxUSD)}</b><span>Budget</span></div></div>
         <div class="stat"><div><b>${m.RTCriticsPct ?? "—"}%</b><span>Rotten Tomatoes critics</span></div><div><b>${m.RTAudiencePct ?? "—"}%</b><span>Rotten Tomatoes audience</span></div><div><b>${m.MetacriticScore ?? "—"}</b><span>Metacritic</span></div><div><b>${esc(m.CinemaScore || "—")}</b><span>CinemaScore</span></div></div>`;
    return shell(r, `${band(`${P.link("movie", 10, "Movies")} / ${esc(m.phase)}`, m.Title, `${(m.ReleaseDate || "").slice(0, 4)} · ${esc(m.distributor || "")}`)}
      ${tabsBar(r, [["overview", "Overview"], ["cast", "Cast", m.cast.length], ["crew", "Crew", m.crew.length], ["money", "Box office"]], t)}<div class="content">${body}</div>`);
  }
  function episode(r, e) {
    const t = tabOf(r, "overview");
    const idx = e.seasonEpisodes.findIndex((x) => x.id === e.EpisodeID), prev = e.seasonEpisodes[idx - 1], next = e.seasonEpisodes[idx + 1];
    const epLink = (x, l) => (x ? (P.record("episode", x.id) ? P.link("episode", x.id, l) : `<span title="Not in prototype">${l}</span>`) : "");
    const body = t === "overview"
      ? `<div class="ov wide">${img(e.Title, "still", PAL.still)}<div>${kv([["Series", esc(e.seriesTitle)], ["Season", e.SeasonNumber], ["Episode", e.EpisodeNumber], ["Year", e.ReleaseYear], ["Runtime", e.RuntimeMinutes ? e.RuntimeMinutes + " min" : null], ["Phase", esc(e.phase)], ["IMDb", `${e.IMDBRating} (${(e.IMDbVotes || 0).toLocaleString()} votes)`]])}
         <p>${epLink(prev, `‹ Previous: ${esc(prev?.title || "")}`)} ${prev && next ? " | " : ""} ${epLink(next, `Next: ${esc(next?.title || "")} ›`)}</p></div></div>
         <h2 class="sec">Season ${e.SeasonNumber}</h2>${table("eps", [{ h: "#", k: "num", num: 1 }, { h: "Title", k: "title" }], e.seasonEpisodes.map((x) => ({ ...x, title_h: x.id === e.EpisodeID ? `<b>${esc(x.title)}</b>` : epLink(x, esc(x.title || "Untitled")) })))}`
      : t === "cast" ? castTable("ecast", e)
      : table("ecrew", [{ h: "Role", k: "role" }, { h: "Person", k: "person" }], e.crew.map((c) => ({ ...c, person_h: personLink(c.personId, c.person) })));
    return shell(r, `${band(`${esc(e.seriesTitle)} / Season ${e.SeasonNumber} / Episode ${e.EpisodeNumber}`, e.Title || "Untitled episode", `${e.ReleaseYear || ""} · ${e.RuntimeMinutes || "—"} min`)}
      ${tabsBar(r, [["overview", "Overview"], ["cast", "Cast", e.cast.length], ["crew", "Crew", e.crew.length]], t)}<div class="content">${body}</div>`);
  }
  function browse(r) {
    const rows = P.browseRows(r), shown = rows.slice(0, r.n);
    return shell(r, `${band("Browse", "People", `${P.D.personIndex.length.toLocaleString()} people in the database`)}
      ${tabsBar(r, [["all", "Everyone"], ["cast", "Cast"], ["crew", "Crew"]], r.filter, false)}
      <div class="content"><p><input data-q type="search" value="${esc(r.q)}" placeholder="Filter by name" aria-label="Filter people by name" style="font:inherit;padding:8px 10px;border:2px solid #c9c9cd;width:min(360px,100%)"> <span style="color:#5E5E66">${rows.length} found</span></p>
      ${table("people", [{ h: "", k: "face" }, { h: "Name", k: "name" }, { h: "Born", k: "born" }, { h: "Cast credits", k: "castCount", num: 1 }, { h: "Crew credits", k: "crewCount", num: 1 }],
        shown.map((p) => ({ ...p, face_h: img(p.name, "portrait", PAL.person), name_h: personLink(p.id, p.name), born: p.born || p.bornYear })))}
      ${rows.length > shown.length ? `<div class="pager"><button class="btn line" data-more>Show 60 more</button><span>Showing ${shown.length} of ${rows.length}</span></div>` : ""}</div>`);
  }
  function edit(r, rec) {
    const castable = r.page === "movie" || r.page === "episode";
    if (!S.stage || S.stage.key !== r.page + r.id) S.stage = { key: r.page + r.id, adds: [], removes: new Set() };
    const title = rec.PersonName || rec.CharacterName || rec.Title;
    return shell(r, `${band(`Editing ${r.page}`, title, "Changes are saved together when you press Save.")}
      <div class="content"><form class="form" data-form onsubmit="return false">${P.fieldInputs(r.page, rec)}</form>
      ${castable ? `<h2 class="sec">Cast</h2>${castTable("editcast", rec, S.stage)}
        <div class="addrow">${picker("person", "Person")}${picker("character", "Character")}<label><input type="checkbox" data-voice> Voice</label><button class="btn" style="margin:0" data-stage-add>Add row</button></div><p class="err" data-err hidden></p>` : ""}
      ${r.page === "person" ? `<p style="color:#5E5E66">Cast and crew credits are edited from the movie or episode they belong to.</p>` : ""}</div>
      <div class="sticky"><button class="btn red" data-save>Save ${r.page}</button><a class="btn line" data-nav href="${P.href({ mode: "view" })}">Cancel</a>
        <span>${castable ? `${S.stage.adds.length} to add · ${S.stage.removes.size} to remove` : ""}</span></div>`);
  }

  P.register("C", {
    render(r, rec) {
      if (r.mode === "edit" && r.page !== "browse") return edit(r, rec);
      S.stage = null; // leaving the edit page (Save or Cancel) discards anything staged
      return { person, character, movie, episode, browse }[r.page](r, rec);
    },
    missing(r) { return shell(r, `${band("Not found", "Not in this prototype", "")}<div class="content"><p>This ${esc(r.page)} isn't in the prototype's data slice. Pick a page from the bar below.</p></div>`); },
    wire(root, r, rec) {
      root.querySelector(".mc-side .pk")?.addEventListener("pick", (e) => P.go({ page: "person", id: e.detail.id, mode: "view" }));
      root.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => {
        if (r.page === "browse") return P.go({ filter: b.dataset.tab, n: 60 }, true);
        S.tab[r.page + r.id] = b.dataset.tab; P.rerender();
      }));
      root.querySelectorAll("table.dt th").forEach((th) => (th.onclick = () => {
        const id = th.closest("table").dataset.table, col = +th.dataset.col, cur = S.sort[id];
        S.sort[id] = { col, dir: cur && cur.col === col ? -cur.dir : 1 }; P.rerender();
      }));
      const q = root.querySelector("[data-q]");
      if (q) q.oninput = () => { history.replaceState(null, "", P.href({ q: q.value, n: 60 })); P.rerender(); const nq = document.querySelector("[data-q]"); nq.focus(); nq.setSelectionRange(nq.value.length, nq.value.length); };
      const more = root.querySelector("[data-more]"); if (more) more.onclick = () => { history.replaceState(null, "", P.href({ n: r.n + 60 })); P.rerender(); };
      if (r.mode !== "edit") return;
      const st = S.stage;
      // Preserve typed-but-unsaved field values across staging re-renders.
      const keepForm = () => { const f = root.querySelector("[data-form]"); st.form = Object.fromEntries(new FormData(f)); };
      if (st.form) Object.entries(st.form).forEach(([k, v]) => { const el = root.querySelector(`[data-form] [name="${k}"]`); if (el) el.value = v; });
      root.querySelectorAll("[data-rm]").forEach((x) => (x.onchange = () => { keepForm(); x.checked ? st.removes.add(+x.dataset.rm) : st.removes.delete(+x.dataset.rm); P.rerender(); }));
      root.querySelectorAll("[data-unadd]").forEach((x) => (x.onclick = () => { keepForm(); st.adds.splice(+x.dataset.unadd, 1); P.rerender(); }));
      const addBtn = root.querySelector("[data-stage-add]");
      if (addBtn) addBtn.onclick = () => {
        const [pi, ci] = root.querySelectorAll(".addrow .pk-input"), err = root.querySelector("[data-err]");
        const p = P.D.personIndex.find((x) => x.id === +pi.dataset.value), c = P.D.characterIndex.find((x) => x.id === +ci.dataset.value);
        if (!p || !c) { err.textContent = "Pick both a person and a character from the lists."; err.hidden = false; return; }
        keepForm(); st.adds.push({ personId: p.id, person: p.name, characterId: c.id, character: c.name, isVoice: root.querySelector("[data-voice]").checked }); P.rerender();
      };
      root.querySelector("[data-save]").onclick = () => {
        P.saveFields(r.page, r.id, root.querySelector("[data-form]"));
        [...st.removes].sort((a, b) => b - a).forEach((i) => P.removeCastCredit(r.page, r.id, i));
        st.adds.forEach((a) => P.addCastCredit(r.page, r.id, a.personId, a.characterId, a.isVoice));
        S.stage = null; P.go({ mode: "view" });
      };
    },
  });
})();

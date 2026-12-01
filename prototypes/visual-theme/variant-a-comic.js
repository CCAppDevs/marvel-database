// PROTOTYPE, throw away. Variant A: Comic book. Layout = a comic page of panels; editing = inline (click a caption).
(function () {
  const { esc, img, picker, money, fmtDate, kindLabel, titleLink, personLink, charLink } = P;
  const PAL = {
    person: { bg: "#00AEEF", accent: "#111", fg: "#FFE600", font: "Bangers, sans-serif" },
    character: { bg: "#EC008C", accent: "#111", fg: "#FFE600", font: "Bangers, sans-serif" },
    poster: { bg: "#FFE600", accent: "#111", fg: "#EC008C", font: "Bangers, sans-serif" },
    still: { bg: "#111", accent: "#00AEEF", fg: "#FFE600", font: "Bangers, sans-serif" },
  };

  const css = `
  html[data-variant=A] body { margin: 0; background: #FBF7EC; color: #111; font: 17px/1.45 "Comic Neue", "Comic Sans MS", sans-serif; }
  html[data-variant=A] a { color: inherit; text-decoration-thickness: 2px; text-underline-offset: 3px; }
  html[data-variant=A] a:hover { color: #EC008C; }
  html[data-variant=A] :focus-visible { outline: 3px solid #EC008C; outline-offset: 2px; }
  .ca-page { max-width: 1120px; margin: 0 auto; padding: 18px 18px 120px; }
  .ca-top { display: flex; gap: 14px; align-items: center; justify-content: space-between; margin-bottom: 14px; font-family: Bangers, sans-serif; letter-spacing: .04em; }
  .ca-top nav { display: flex; gap: 14px; font-size: 20px; }
  .ca-brand { font-size: 26px; background: #111; color: #FFE600; padding: 2px 12px; transform: skew(-8deg); }
  .ca-title { font-family: Bangers, sans-serif; font-weight: 400; font-size: clamp(48px, 8vw, 104px); line-height: .9; margin: 6px 0 14px;
    letter-spacing: .02em; color: #FFE600; -webkit-text-stroke: 3px #111; paint-order: stroke fill;
    text-shadow: 5px 5px 0 #00AEEF, -3px -2px 0 #EC008C; transform: rotate(-1.5deg); }
  .ca-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 12px; }
  .ca-panel { position: relative; background: #fff; border: 3px solid #111; padding: 14px; overflow: hidden; }
  .ca-panel.dots { background-color: #fff; background-image: radial-gradient(rgba(0,174,239,.28) 1.6px, transparent 1.8px); background-size: 9px 9px; }
  .ca-panel.pink { background-image: radial-gradient(rgba(236,0,140,.22) 1.6px, transparent 1.8px); background-size: 9px 9px; }
  .ca-panel.ink { background: #111; color: #FBF7EC; }
  .ca-panel img { display: block; width: 100%; height: auto; border: 3px solid #111; }
  .ca-panel.art { padding: 0; border-width: 4px; } .ca-panel.art img { border: 0; }
  .s2 { grid-column: span 2; } .s3 { grid-column: span 3; } .s4 { grid-column: span 4; } .s6 { grid-column: span 6; } .r2 { grid-row: span 2; }
  .cap { display: inline-block; background: #FFE600; border: 2px solid #111; padding: 2px 9px; margin: 0 6px 8px 0; font-size: 15px; box-shadow: 3px 3px 0 #111; }
  .cap b { font-family: Bangers, sans-serif; font-weight: 400; letter-spacing: .05em; margin-right: 6px; font-size: 16px; }
  .cap.edit { cursor: text; } .cap.edit:hover { background: #fff27a; } .cap.edit:hover::after { content: " ✎"; }
  .cap input { font: inherit; border: 0; border-bottom: 2px solid #111; background: #fff; width: 14ch; }
  .ca-h { font-family: Bangers, sans-serif; font-weight: 400; font-size: 30px; letter-spacing: .04em; margin: 0 0 10px; }
  .ca-h small { font-family: "Comic Neue", sans-serif; font-size: 15px; letter-spacing: 0; margin-left: 8px; }
  .bubble { position: relative; background: #fff; border: 3px solid #111; border-radius: 28px; padding: 14px 18px; margin: 4px 4px 22px; font-size: 18px; }
  .bubble::after { content: ""; position: absolute; left: 38px; bottom: -22px; border: 11px solid transparent; border-top: 14px solid #111; }
  .credits { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
  .credit { position: relative; border: 3px solid #111; background: #fff; padding: 8px 10px; font-size: 15px; }
  .credit .t { font-weight: 700; display: block; } .credit .as { font-style: italic; } .credit .k { font-family: Bangers, sans-serif; letter-spacing: .05em; color: #EC008C; }
  .credit.new { outline: 4px solid #00AEEF; }
  .credit img { width: 100%; border: 2px solid #111; margin-bottom: 6px; }
  .x { position: absolute; top: 4px; right: 4px; width: 26px; height: 26px; border: 2px solid #111; background: #FFE600; font-weight: 700; cursor: pointer; border-radius: 50%; line-height: 1; }
  .add { border: 3px dashed #111; background: repeating-linear-gradient(45deg, #fff, #fff 8px, #FBF7EC 8px, #FBF7EC 16px); }
  .add label { display: block; font-size: 14px; margin: 6px 0 2px; font-weight: 700; }
  .add .pk-input, .ca-search { width: 100%; box-sizing: border-box; font: inherit; border: 2px solid #111; padding: 6px 8px; background: #fff; }
  .pk-list { background: #fff; border: 3px solid #111; box-shadow: 5px 5px 0 #111; }
  .pk-opt.on, .pk-opt:hover { background: #FFE600; }
  .btn { font-family: Bangers, sans-serif; font-size: 20px; letter-spacing: .05em; background: #EC008C; color: #fff; border: 3px solid #111; padding: 4px 16px; box-shadow: 4px 4px 0 #111; cursor: pointer; margin-top: 10px; }
  .btn:active { transform: translate(2px,2px); box-shadow: 2px 2px 0 #111; }
  .err { color: #c00; font-weight: 700; margin: 6px 0 0; }
  .burst { width: 100%; aspect-ratio: 1; display: grid; place-items: center; text-align: center; background: #EC008C; color: #FFE600; padding: 18%; box-sizing: border-box;
    clip-path: polygon(50% 0,61% 30%,95% 18%,72% 45%,100% 60%,68% 66%,78% 100%,50% 76%,22% 100%,32% 66%,0 60%,28% 45%,5% 18%,39% 30%); font-family: Bangers, sans-serif; font-size: 22px; letter-spacing: .04em; }
  .strip { display: flex; flex-wrap: wrap; gap: 6px; }
  .strip a, .strip span { display: grid; place-items: center; min-width: 40px; height: 40px; border: 3px solid #111; background: #fff; font-family: Bangers, sans-serif; font-size: 20px; text-decoration: none; }
  .strip .cur { background: #111; color: #FFE600; }
  .gem { display: inline-block; width: 14px; height: 14px; transform: rotate(45deg); border: 2px solid #111; margin-right: 6px; }
  .chips label { margin-right: 12px; font-weight: 700; }
  @media (max-width: 760px) { .ca-grid { grid-template-columns: repeat(2, 1fr); } .s2,.s3,.s4,.s6 { grid-column: span 2; } .r2 { grid-row: auto; } }
  `;
  document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);
  const STONE = { Space: "#2f6fff", Mind: "#ffd400", Reality: "#e3121b", Power: "#8a2be2", Time: "#1fbf4a", Soul: "#ff8a00" };

  const top = () => `<div class="ca-top"><span class="ca-brand">The MCU Files</span>
    <nav>${P.link("browse", 0, "People")} ${P.link("movie", 10, "Movies")} ${P.link("episode", 1, "Series")} ${P.link("character", 1, "Characters")}</nav></div>`;
  // An editable caption box: click to edit in place.
  const cap = (label, field, value, display) =>
    `<span class="cap edit" tabindex="0" role="button" data-edit="${field}" data-value="${esc(value ?? "")}" title="Click to edit"><b>${esc(label)}</b>${display ?? esc(value ?? "—")}</span>`;
  const capRO = (label, value) => (value == null || value === "" ? "" : `<span class="cap"><b>${esc(label)}</b>${value}</span>`);

  function castCards(list, opts = {}) {
    return list.map((r, i) => `<div class="credit${r.isNew ? " new" : ""}">
      ${opts.removable ? `<button class="x" data-remove="${i}" aria-label="Remove ${esc(r.person)} as ${esc(r.character)}">×</button>` : ""}
      ${opts.faces ? img(r.person, "portrait", PAL.person) : ""}
      <span class="t">${personLink(r.personId, r.person)}</span>
      <span class="as">as ${charLink(r.characterId, r.character)}${r.isVoice ? " (voice)" : ""}</span></div>`).join("");
  }
  const addPanel = () => `<div class="credit add" data-add>
      <span class="ca-h" style="font-size:22px">Add a cast credit</span>
      <label>Person</label>${picker("person", "Type a name…")}
      <label>Character</label>${picker("character", "Type a character…")}
      <label><input type="checkbox" data-voice> Voice role</label>
      <button class="btn" data-add-btn>Add credit</button><p class="err" data-err hidden></p></div>`;

  function person(r, p) {
    const cast = p.cast, crew = p.crew;
    return `<div class="ca-page">${top()}<h1 class="ca-title">${esc(p.PersonName)}</h1>
    <div class="ca-grid">
      <div class="ca-panel art s2 r2">${img(p.PersonName, "portrait", PAL.person)}</div>
      <div class="ca-panel dots s4">
        ${cap("Born", "BirthDate", p.BirthDate, esc(fmtDate(p.BirthDate) || p.BirthYear || "—"))}
        ${cap("Birth name", "BirthName", p.BirthName)}
        ${cap("From", "BirthPlace", p.BirthPlace)}
        ${p.DeathDate || p.DeathYear ? cap("Died", "DeathDate", p.DeathDate, esc(fmtDate(p.DeathDate) || p.DeathYear)) : ""}
        <div>${p.professions.map((x) => `<span class="cap" style="background:#fff">${esc(x)}</span>`).join("")}</div>
      </div>
      <div class="ca-panel ink s2"><span class="ca-h" style="color:#FFE600">${cast.length}</span><br>cast credit${cast.length === 1 ? "" : "s"}</div>
      <div class="ca-panel pink s2"><span class="ca-h">${crew.length}</span><br>crew credit${crew.length === 1 ? "" : "s"}</div>
      ${cast.length ? `<div class="ca-panel s6"><h2 class="ca-h">In front of the camera <small>${cast.length} cast credits</small></h2><div class="credits">
        ${cast.map((c) => `<div class="credit"><span class="k">${kindLabel[c.kind]} ${esc(c.year || "")}</span><span class="t">${titleLink(c.kind, c.id, c.title)}</span><span class="as">as ${charLink(c.characterId, c.character)}${c.isVoice ? " (voice)" : ""}</span></div>`).join("")}</div></div>` : ""}
      ${crew.length ? `<div class="ca-panel dots s6"><h2 class="ca-h">Behind the camera <small>${crew.length} crew credits</small></h2><div class="credits">
        ${crew.map((c) => `<div class="credit"><span class="k">${esc(c.role)}</span><span class="t">${titleLink(c.kind, c.id, c.title)}</span><span>${kindLabel[c.kind]} ${esc(c.year || "")}</span></div>`).join("")}</div></div>` : ""}
    </div></div>`;
  }

  function character(r, c) {
    const all = c.portrayals.concat(c.seriesPortrayals);
    const actors = [...new Map(all.map((x) => [x.personId, x])).values()];
    return `<div class="ca-page">${top()}<h1 class="ca-title">${esc(c.CharacterName)}</h1>
    <div class="ca-grid">
      <div class="ca-panel art s2 r2">${img(c.CharacterName, "portrait", PAL.character)}</div>
      <div class="ca-panel dots s4"><div class="bubble" data-edit-block="Description" tabindex="0" role="button" title="Click to edit">${esc(c.Description || "No description yet. Click to write one.")}</div>
        ${cap("Real name", "RealName", c.RealName)} ${capRO("Species", esc(c.species))} ${c.isHero ? capRO("Hero", "Yes") : ""}
        <div>${c.teams.map((t) => `<span class="cap" style="background:#00AEEF;color:#fff">${esc(t)}</span>`).join("")}</div></div>
      <div class="ca-panel ink s4"><h2 class="ca-h" style="color:#FFE600">Played by</h2>${actors.map((a) => `<span class="cap" style="color:#111">${personLink(a.personId, a.person)}</span>`).join("")}</div>
      <div class="ca-panel s6"><h2 class="ca-h">Appearances <small>${all.length} credits</small></h2><div class="credits">
        ${all.map((x) => `<div class="credit"><span class="k">${kindLabel[x.kind]} ${esc(x.year || "")}</span><span class="t">${titleLink(x.kind, x.id, x.title)}</span><span>${personLink(x.personId, x.person)}${x.isVoice ? " (voice)" : ""}</span></div>`).join("")}</div></div>
      ${c.deaths.map((d) => `<div class="ca-panel pink s2"><div class="burst">Died in ${esc(d.movie)}</div></div>
        <div class="ca-panel s4"><h2 class="ca-h">Death</h2><div class="bubble">${esc(d.cause || "Cause unknown")}</div>${capRO("Manner", esc(d.manner))} ${capRO("Killed by", esc(d.killedBy))}</div>`).join("")}
      ${c.resurrections.length ? `<div class="ca-panel dots s6"><h2 class="ca-h">Came back</h2>${c.resurrections.map((x) => `<span class="cap">${esc(x.movie)}</span>`).join("")}</div>` : ""}
    </div></div>`;
  }

  function movie(r, m) {
    const facts = `${cap("Released", "ReleaseDate", m.ReleaseDate, esc(fmtDate(m.ReleaseDate) || "—"))}${cap("Runtime", "RuntimeMinutes", m.RuntimeMinutes, esc((m.RuntimeMinutes || "—") + " min"))}
      ${cap("Rated", "MPAARating", m.MPAARating)}${cap("IMDb", "IMDBRating", m.IMDBRating)}${capRO("Phase", esc(`${m.phase}, ${m.saga}`))}${capRO("Distributor", esc(m.distributor))}`;
    return `<div class="ca-page">${top()}<h1 class="ca-title">${esc(m.Title)}</h1>
    <div class="ca-grid">
      <div class="ca-panel art s2 r2">${img(m.Title, "poster", PAL.poster)}</div>
      <div class="ca-panel dots s4">${facts}</div>
      <div class="ca-panel ink s2"><span class="ca-h" style="color:#FFE600">${money(m.WorldwideGrossUSD)}</span><br>worldwide gross</div>
      <div class="ca-panel pink s2"><span class="ca-h">${m.RTCriticsPct ?? "—"}%</span><br>Rotten Tomatoes critics</div>
      ${m.stones.length ? `<div class="ca-panel s6"><h2 class="ca-h">Infinity Stones</h2>${m.stones.map((s) => `<span class="cap" style="background:#fff"><i class="gem" style="background:${STONE[s]}"></i>${esc(s)}</span>`).join("")}</div>` : ""}
      <div class="ca-panel s6"><h2 class="ca-h">Cast <small>${m.cast.length} credits · × removes, the dashed panel adds</small></h2>
        <div class="credits" data-castroot>${castCards(m.cast, { removable: true, faces: true })}${addPanel()}</div></div>
      <div class="ca-panel dots s6"><h2 class="ca-h">Crew</h2><div class="credits">${m.crew.map((c) => `<div class="credit"><span class="k">${esc(c.role)}</span><span class="t">${personLink(c.personId, c.person)}</span></div>`).join("")}</div></div>
    </div></div>`;
  }

  function episode(r, e) {
    const label = `S${e.SeasonNumber} E${e.EpisodeNumber}`;
    return `<div class="ca-page">${top()}
    <span class="cap">${esc(e.seriesTitle)}</span><span class="cap" style="background:#fff">Season ${e.SeasonNumber}</span>
    <h1 class="ca-title">${esc(e.Title || "Untitled episode")}</h1>
    <div class="ca-grid">
      <div class="ca-panel art s4">${img(e.Title, "still", PAL.still)}</div>
      <div class="ca-panel dots s2">${capRO("Episode", label)}${cap("Year", "ReleaseYear", e.ReleaseYear)}${cap("Runtime", "RuntimeMinutes", e.RuntimeMinutes, esc((e.RuntimeMinutes || "—") + " min"))}${cap("IMDb", "IMDBRating", e.IMDBRating)}${capRO("Phase", esc(e.phase))}</div>
      <div class="ca-panel s6"><h2 class="ca-h">Season ${e.SeasonNumber} episodes</h2><div class="strip">
        ${e.seasonEpisodes.map((x) => x.id === e.EpisodeID ? `<span class="cur" title="${esc(x.title)}">${x.num}</span>` : P.record("episode", x.id) ? P.link("episode", x.id, x.num) : `<span title="${esc(x.title || "")} (not in prototype)">${x.num}</span>`).join("")}</div></div>
      <div class="ca-panel s6"><h2 class="ca-h">Cast <small>${e.cast.length} credits</small></h2><div class="credits" data-castroot>${castCards(e.cast, { removable: true, faces: true })}${addPanel()}</div></div>
      <div class="ca-panel dots s6"><h2 class="ca-h">Crew</h2><div class="credits">${e.crew.map((c) => `<div class="credit"><span class="k">${esc(c.role)}</span><span class="t">${personLink(c.personId, c.person)}</span></div>`).join("")}</div></div>
    </div></div>`;
  }

  function browse(r) {
    const rows = P.browseRows(r), shown = rows.slice(0, r.n);
    const radio = (v, l) => `<label><input type="radio" name="f" value="${v}"${r.filter === v ? " checked" : ""}> ${l}</label>`;
    return `<div class="ca-page">${top()}<h1 class="ca-title">Roll call</h1>
    <div class="ca-grid"><div class="ca-panel dots s6">
      <input class="ca-search" data-q type="search" value="${esc(r.q)}" placeholder="Search ${P.D.personIndex.length} people by name" aria-label="Search people">
      <p class="chips">${radio("all", "Everyone")}${radio("cast", "Cast")}${radio("crew", "Crew")} <span>${rows.length} found</span></p></div>
      <div class="ca-panel s6"><div class="credits">${shown.map((p) => `<div class="credit">${img(p.name, "portrait", PAL.person)}<span class="t">${personLink(p.id, p.name)}</span><span>${p.castCount} cast · ${p.crewCount} crew</span></div>`).join("")}</div>
      ${rows.length > shown.length ? `<button class="btn" data-more>Show ${Math.min(60, rows.length - shown.length)} more</button>` : ""}</div></div></div>`;
  }

  P.register("A", {
    render(r, rec) { return { person, character, movie, episode, browse }[r.page](r, rec); },
    missing(r) { return `<div class="ca-page">${top()}<h1 class="ca-title">Not in this issue</h1><div class="ca-panel dots"><div class="bubble">This ${esc(r.page)} isn't in the prototype's data slice. Use the page menu in the bar below.</div></div></div>`; },
    wire(root, r) {
      // Inline edit: caption box turns into an input; Enter or blur saves, Escape cancels.
      root.querySelectorAll("[data-edit]").forEach((el) => {
        const start = () => {
          if (el.querySelector("input")) return;
          const label = el.querySelector("b").outerHTML;
          el.innerHTML = `${label}<input value="${esc(el.dataset.value)}" aria-label="${esc(el.dataset.edit)}">`;
          const inp = el.querySelector("input"); inp.focus(); inp.select();
          let done = false;
          const finish = (save) => { if (done) return; done = true; if (save) P.setField(r.page, r.id, el.dataset.edit, inp.value.trim()); P.rerender(); };
          inp.onkeydown = (e) => { if (e.key === "Enter") finish(true); if (e.key === "Escape") finish(false); };
          inp.onblur = () => finish(true);
        };
        el.onclick = start; el.onkeydown = (e) => { if (e.key === "Enter" && !el.querySelector("input")) start(); };
      });
      root.querySelectorAll("[data-edit-block]").forEach((el) => {
        el.onclick = () => {
          if (el.querySelector("textarea")) return;
          const rec = P.record(r.page, r.id), f = el.dataset.editBlock;
          el.innerHTML = `<textarea rows="4" style="width:100%;font:inherit;border:0" aria-label="${f}">${esc(rec[f] || "")}</textarea><small>Click outside to save · Esc cancels</small>`;
          const ta = el.querySelector("textarea"); ta.focus();
          let done = false;
          ta.onkeydown = (e) => { if (e.key === "Escape") { done = true; P.rerender(); } };
          ta.onblur = () => { if (done) return; done = true; P.setField(r.page, r.id, f, ta.value.trim()); P.rerender(); };
        };
      });
      root.querySelectorAll("[data-remove]").forEach((b) => (b.onclick = () => { P.removeCastCredit(r.page, r.id, +b.dataset.remove); P.rerender(); }));
      const add = root.querySelector("[data-add]");
      if (add) add.querySelector("[data-add-btn]").onclick = () => {
        const [pi, ci] = add.querySelectorAll(".pk-input");
        const err = P.addCastCredit(r.page, r.id, +pi.dataset.value, +ci.dataset.value, add.querySelector("[data-voice]").checked);
        if (err) { const e = add.querySelector("[data-err]"); e.textContent = err; e.hidden = false; } else P.rerender();
      };
      const q = root.querySelector("[data-q]");
      if (q) {
        q.oninput = () => { history.replaceState(null, "", P.href({ q: q.value, n: 60 })); P.rerender(); const nq = document.querySelector("[data-q]"); nq.focus(); nq.setSelectionRange(nq.value.length, nq.value.length); };
        root.querySelectorAll("input[name=f]").forEach((x) => (x.onchange = () => P.go({ filter: x.value, n: 60 }, true)));
        const more = root.querySelector("[data-more]"); if (more) more.onclick = () => { history.replaceState(null, "", P.href({ n: r.n + 60 })); P.rerender(); };
      }
    },
  });
})();

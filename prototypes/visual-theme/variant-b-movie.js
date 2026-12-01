// PROTOTYPE, throw away. Variant B: Movie. Layout = full-bleed hero + horizontal rails + poster billing block;
// editing = a side drawer (details form, or cast manager with pickers).
(function () {
  const { esc, img, placeholder, picker, money, fmtDate, kindLabel, titleLink, personLink, charLink } = P;
  const PAL = {
    person: { bg: "#3a1420", accent: "#6b2a3a", fg: "#ECE9E4", font: "'Bebas Neue', sans-serif" },
    poster: { bg: "#14060A", accent: "#FFC857", fg: "#FFC857", font: "'Bebas Neue', sans-serif" },
    still: { bg: "#2b0b14", accent: "#8a5a66", fg: "#ECE9E4", font: "'Bebas Neue', sans-serif" },
  };

  const css = `
  html[data-variant=B] { --below-nav: 112px; }
  html[data-variant=B] body { margin: 0; background: #2B0B14; color: #ECE9E4; font: 17px/1.5 "Archivo Narrow", "Arial Narrow", sans-serif; }
  html[data-variant=B] a { color: inherit; text-decoration: none; } html[data-variant=B] a:hover { color: #FFC857; }
  html[data-variant=B] :focus-visible { outline: 2px solid #FFC857; outline-offset: 3px; }
  .mb-nav { position: absolute; top: 0; left: 0; right: 0; z-index: 3; display: flex; justify-content: space-between; align-items: center; padding: 18px 40px; }
  .mb-mark { font: 28px/1 "Bebas Neue", sans-serif; letter-spacing: .12em; color: #FFC857; padding: 6px 14px; border: 2px solid #FFC857; border-radius: 6px;
    box-shadow: 0 0 0 4px #2B0B14, 0 0 0 6px rgba(255,200,87,.5); }
  .mb-nav nav { display: flex; gap: 26px; font-size: 16px; letter-spacing: .04em; }
  .mb-hero { position: relative; display: flex; padding: var(--below-nav) 40px 48px; overflow: hidden; isolation: isolate; }
  .mb-backdrop { position: absolute; inset: -40px; z-index: -2; background-size: cover; background-position: center; filter: blur(28px) saturate(1.2); opacity: .7; }
  .mb-hero::before { content: ""; position: absolute; inset: 0; z-index: -1; background: linear-gradient(180deg, rgba(43,11,20,.2) 0%, rgba(43,11,20,.75) 55%, #2B0B14 100%), linear-gradient(90deg, rgba(20,6,10,.85), transparent 70%); }
  .mb-hero-inner { display: flex; gap: 40px; align-items: center; max-width: 1200px; width: 100%; }
  .mb-poster { width: 240px; flex: none; border-radius: 4px; box-shadow: 0 30px 60px rgba(0,0,0,.6); }
  .mb-poster.wide { width: 420px; }
  .mb-title { font: 400 clamp(56px, 9vw, 128px)/.86 "Bebas Neue", sans-serif; letter-spacing: .01em; margin: 0 0 16px; }
  .mb-meta { display: flex; flex-wrap: wrap; gap: 8px 22px; color: #cfc6c2; font-size: 17px; margin-bottom: 18px; }
  .mb-meta b { color: #ECE9E4; font-weight: 700; }
  .mb-lede { max-width: 62ch; color: #ddd3cf; font-size: 18px; margin: 0 0 20px; }
  .mb-btn { font: 500 15px/1 "Archivo Narrow", sans-serif; letter-spacing: .06em; padding: 12px 22px; border-radius: 999px; border: 1px solid #FFC857; background: #FFC857; color: #14060A; cursor: pointer; }
  .mb-btn.ghost { background: transparent; color: #FFC857; }
  .mb-btn + .mb-btn { margin-left: 10px; }
  .mb-sec { padding: 30px 40px 10px; max-width: 1400px; }
  .mb-sec h2 { font: 400 34px/1 "Bebas Neue", sans-serif; letter-spacing: .04em; margin: 0 0 14px; display: flex; align-items: baseline; gap: 14px; }
  .mb-sec h2 small { font: 15px "Archivo Narrow", sans-serif; color: #b9aaa7; letter-spacing: 0; }
  .rail { display: grid; grid-auto-flow: column; grid-auto-columns: 150px; gap: 16px; overflow-x: auto; padding: 4px 2px 6px; scroll-snap-type: x mandatory; scroll-behavior: smooth; scrollbar-width: none; }
  .rail::-webkit-scrollbar { display: none; }
  .rail.wide { grid-auto-columns: 260px; }
  /* carousel: arrows page by one visible width; edge fades show there is more; dots show position */
  .carousel { position: relative; }
  .carousel::before, .carousel::after { content: ""; position: absolute; top: 0; bottom: 34px; width: 70px; z-index: 1; pointer-events: none; transition: opacity .2s; }
  .carousel::before { left: 0; background: linear-gradient(90deg, #2B0B14, transparent); }
  .carousel::after { right: 0; background: linear-gradient(270deg, #2B0B14, transparent); }
  .carousel.at-start::before, .carousel.at-end::after { opacity: 0; }
  .car-btn { position: absolute; top: calc(50% - 40px); z-index: 2; width: 48px; height: 48px; border-radius: 50%; border: 1px solid #FFC857; background: rgba(20,6,10,.85);
    color: #FFC857; font-size: 22px; line-height: 1; cursor: pointer; display: grid; place-items: center; transition: opacity .2s, background .2s; }
  .car-btn:hover { background: #FFC857; color: #14060A; }
  .car-btn.prev { left: -6px; } .car-btn.next { right: -6px; }
  .car-btn[disabled] { opacity: 0; pointer-events: none; }
  .car-dots { display: flex; justify-content: center; gap: 8px; height: 34px; align-items: center; }
  .car-dots button { width: 22px; height: 4px; padding: 0; border: 0; border-radius: 2px; background: #6b2a3a; cursor: pointer; }
  .car-dots button[aria-current=true] { background: #FFC857; width: 34px; }
  @media (prefers-reduced-motion: reduce) { .rail { scroll-behavior: auto; } }
  .card { scroll-snap-align: start; font-size: 15px; line-height: 1.3; }
  .card img { width: 100%; display: block; border-radius: 4px; margin-bottom: 8px; transition: transform .2s; }
  .card:hover img { transform: translateY(-3px); }
  .card .n { font-weight: 700; display: block; } .card .s { color: #b9aaa7; display: block; }
  .card.new img { outline: 3px solid #FFC857; }
  .card.plus { display: grid; place-items: center; aspect-ratio: 2/3; border: 2px dashed #8a5a66; border-radius: 4px; cursor: pointer; background: none; color: #FFC857; font: 400 22px/1.1 "Bebas Neue", sans-serif; letter-spacing: .05em; }
  .billing { margin: 20px auto 40px; max-width: 900px; text-align: center; font-family: "Archivo Narrow", sans-serif; text-transform: uppercase; color: #cfc6c2;
    font-size: 15px; line-height: 1.25; letter-spacing: .02em; transform: scaleY(1.35); transform-origin: top; padding-bottom: 20px; }
  .billing .r { font-size: 11px; color: #9c8d8a; margin: 0 4px 0 12px; } .billing .p { font-weight: 700; color: #ECE9E4; }
  .billing-wrap { padding: 10px 40px 40px; border-top: 1px solid rgba(255,200,87,.15); }
  /* flex-wrap with grow: the last row's cells stretch to fill it, so no empty block is left over */
  .facts { display: flex; flex-wrap: wrap; gap: 1px; background: rgba(255,255,255,.08); border-radius: 6px; overflow: hidden; margin: 0; }
  .facts div { flex: 1 1 200px; background: #2B0B14; padding: 14px 16px; } .facts dt { color: #b9aaa7; font-size: 14px; } .facts dd { margin: 0; font: 400 30px/1.1 "Bebas Neue", sans-serif; letter-spacing: .03em; }
  .eps .card img { aspect-ratio: 16/9; object-fit: cover; } .eps .cur img { outline: 3px solid #FFC857; }
  .wall { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 22px 16px; }
  .seg { display: inline-flex; border: 1px solid #8a5a66; border-radius: 999px; overflow: hidden; margin-left: 12px; }
  .seg button { background: none; border: 0; color: #ECE9E4; padding: 8px 16px; font: inherit; cursor: pointer; } .seg button[aria-pressed=true] { background: #FFC857; color: #14060A; }
  .mb-search { font: inherit; background: rgba(255,255,255,.06); border: 1px solid #8a5a66; color: #ECE9E4; border-radius: 999px; padding: 10px 18px; width: min(420px, 100%); }
  /* drawer */
  .scrim { position: fixed; inset: 0; background: rgba(10,2,5,.6); z-index: 100; opacity: 0; pointer-events: none; transition: opacity .2s; }
  .drawer { position: fixed; top: 0; right: 0; bottom: 0; width: min(460px, 100vw); z-index: 101; background: #1d070d; border-left: 1px solid #6b2a3a; box-shadow: -20px 0 60px rgba(0,0,0,.5);
    transform: translateX(100%); transition: transform .25s ease; display: flex; flex-direction: column; }
  .open .scrim { opacity: 1; pointer-events: auto; } .open .drawer { transform: none; }
  .drawer header { padding: 22px 26px 8px; font: 400 32px/1 "Bebas Neue", sans-serif; letter-spacing: .04em; display: flex; justify-content: space-between; }
  .drawer header button { background: none; border: 0; color: #ECE9E4; font-size: 26px; cursor: pointer; }
  .drawer .body { padding: 6px 26px 20px; overflow: auto; flex: 1; }
  .drawer footer { padding: 16px 26px; border-top: 1px solid #4a1a26; display: flex; gap: 10px; justify-content: flex-end; }
  .drawer label { display: block; margin-bottom: 14px; } .drawer label > span { display: block; color: #b9aaa7; font-size: 14px; margin-bottom: 4px; }
  .drawer input:not([type=checkbox]), .drawer textarea { width: 100%; box-sizing: border-box; font: inherit; color: #ECE9E4; background: #2B0B14; border: 1px solid #6b2a3a; border-radius: 6px; padding: 9px 12px; }
  .drawer .cast-row { display: flex; align-items: center; gap: 12px; padding: 8px 0; border-bottom: 1px solid #3a1420; }
  .drawer .cast-row img { width: 40px; border-radius: 3px; } .drawer .cast-row div { flex: 1; } .drawer .cast-row small { color: #b9aaa7; display: block; }
  .drawer .cast-row button { background: none; border: 1px solid #6b2a3a; color: #ECE9E4; border-radius: 999px; padding: 4px 12px; cursor: pointer; }
  .pk-list { background: #1d070d; border: 1px solid #6b2a3a; border-radius: 6px; } .pk-opt.on, .pk-opt:hover { background: #4a1a26; }
  .err { color: #ff9a9a; }
  @media (max-width: 760px) { .mb-hero-inner { flex-direction: column; align-items: flex-start; } .mb-poster, .mb-poster.wide { width: 60%; } .mb-nav, .mb-hero, .mb-sec, .billing-wrap { padding-left: 18px; padding-right: 18px; } .mb-nav nav { display: none; } }
  `;
  document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);

  const nav = () => `<div class="mb-nav"><span class="mb-mark">Screening Room</span>
    <nav>${P.link("movie", 10, "Movies")}${P.link("episode", 1, "Series")}${P.link("browse", 0, "People")}${P.link("character", 1, "Characters")}</nav></div>`;
  function hero({ name, shape, pal, title, meta, lede, actions = true, cast = false }) {
    const src = placeholder(name, shape, pal);
    return `${nav()}<section class="mb-hero"><div class="mb-backdrop" style="background-image:url('${src}')"></div><div class="mb-hero-inner">
      <img class="mb-poster${shape === "still" ? " wide" : ""}" src="${src}" alt="Placeholder image for ${esc(name)}">
      <div><h1 class="mb-title">${esc(title)}</h1><div class="mb-meta">${meta.filter(Boolean).join("")}</div>${lede ? `<p class="mb-lede">${esc(lede)}</p>` : ""}
      ${actions ? `<button class="mb-btn" data-open="details">Edit details</button>${cast ? `<button class="mb-btn ghost" data-open="cast">Manage cast</button>` : ""}` : ""}</div></div></section>`;
  }
  const m_ = (label, v) => (v == null || v === "" ? "" : `<span>${label} <b>${esc(v)}</b></span>`);
  const castRail = (list) => `<div class="rail">${list.map((r) => `<div class="card${r.isNew ? " new" : ""}">${img(r.person, "portrait", PAL.person)}<span class="n">${personLink(r.personId, r.person)}</span><span class="s">${charLink(r.characterId, r.character)}${r.isVoice ? " (voice)" : ""}</span></div>`).join("")}<button class="card plus" data-open="cast">+ Add<br>cast credit</button></div>`;
  function billing(crew) {
    const by = {};
    crew.forEach((c) => (by[c.role] = by[c.role] || []).push(personLink(c.personId, c.person, "p")));
    return `<div class="billing-wrap"><div class="billing">${Object.entries(by).map(([role, ps]) => `<span class="r">${esc(role)}</span>${ps.join(" ")}`).join(" ")}</div></div>`;
  }
  const drawer = (r, rec, castable) => `<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="Edit">
    <header><span data-dtitle>Edit details</span><button data-close aria-label="Close">×</button></header>
    <form class="body" data-pane="details" onsubmit="return false">${P.fieldInputs(r.page, rec)}</form>
    ${castable ? `<div class="body" data-pane="cast" hidden>
      <label><span>Person</span>${picker("person", "Search people")}</label>
      <label><span>Character</span>${picker("character", "Search characters")}</label>
      <label><input type="checkbox" data-voice> Voice role</label>
      <button class="mb-btn" data-add-btn>Add to cast</button><p class="err" data-err hidden></p>
      <h3 style="font:400 24px 'Bebas Neue';letter-spacing:.04em;margin:22px 0 4px">Current cast (${rec.cast.length})</h3>
      ${rec.cast.map((c, i) => `<div class="cast-row">${img(c.person, "portrait", PAL.person)}<div>${esc(c.person)}<small>${esc(c.character)}${c.isVoice ? " (voice)" : ""}</small></div><button data-remove="${i}">Remove</button></div>`).join("")}
    </div>` : ""}
    <footer data-foot><button class="mb-btn ghost" data-close>Cancel</button><button class="mb-btn" data-save>Save changes</button></footer></aside>`;

  function person(r, p) {
    const movies = p.cast.filter((c) => c.kind === "movie"), tv = p.cast.filter((c) => c.kind !== "movie");
    return `${hero({ name: p.PersonName, shape: "portrait", pal: PAL.person, title: p.PersonName,
      meta: [m_("Born", fmtDate(p.BirthDate) || p.BirthYear), m_("in", p.BirthPlace), m_("Died", fmtDate(p.DeathDate) || p.DeathYear), m_("", p.professions.join(", "))],
      lede: p.BirthName && p.BirthName !== p.PersonName ? `Born ${p.BirthName}.` : "" })}
    ${movies.length ? `<section class="mb-sec"><h2>Movies <small>${movies.length} cast credits</small></h2><div class="rail">${movies.map((c) => `<div class="card">${img(c.title, "poster", PAL.poster)}<span class="n">${titleLink(c.kind, c.id, c.title)}</span><span class="s">as ${charLink(c.characterId, c.character)} · ${esc(c.year)}</span></div>`).join("")}</div></section>` : ""}
    ${tv.length ? `<section class="mb-sec"><h2>Television <small>${tv.length} cast credits</small></h2><div class="rail wide">${tv.map((c) => `<div class="card">${img(c.title, "still", PAL.still)}<span class="n">${titleLink(c.kind, c.id, c.title)}</span><span class="s">as ${charLink(c.characterId, c.character)} · ${esc(c.year)}</span></div>`).join("")}</div></section>` : ""}
    ${p.crew.length ? `<section class="mb-sec"><h2>Behind the camera <small>${p.crew.length} crew credits</small></h2><div class="rail">${p.crew.map((c) => `<div class="card">${img(c.title, "poster", PAL.poster)}<span class="n">${titleLink(c.kind, c.id, c.title)}</span><span class="s">${esc(c.role)} · ${esc(c.year)}</span></div>`).join("")}</div></section>` : ""}
    ${drawer(r, p, false)}`;
  }
  function character(r, c) {
    const all = c.portrayals.concat(c.seriesPortrayals);
    return `${hero({ name: c.CharacterName, shape: "portrait", pal: PAL.person, title: c.CharacterName,
      meta: [m_("Real name", c.RealName), m_("Species", c.species), c.teams.length ? m_("Teams", c.teams.join(", ")) : ""], lede: c.Description })}
    <section class="mb-sec"><h2>Appearances <small>${all.length}</small></h2><div class="rail">${all.map((x) => `<div class="card">${img(x.title, "poster", PAL.poster)}<span class="n">${titleLink(x.kind, x.id, x.title)}</span><span class="s">${personLink(x.personId, x.person)} · ${esc(x.year)}</span></div>`).join("")}</div></section>
    ${c.deaths.length || c.resurrections.length ? `<section class="mb-sec"><h2>Fate</h2><dl class="facts">${c.deaths.map((d) => `<div><dt>Died in ${esc(d.movie)}${d.manner ? ` (${esc(d.manner)})` : ""}</dt><dd style="font:17px/1.4 'Archivo Narrow'">${esc(d.cause || "Cause unknown")}${d.killedBy ? `. Killed by ${esc(d.killedBy)}.` : ""}</dd></div>`).join("")}${c.resurrections.map((x) => `<div><dt>Returned</dt><dd>${esc(x.movie)}</dd></div>`).join("")}</dl></section>` : ""}
    ${drawer(r, c, false)}`;
  }
  function movie(r, m) {
    return `${hero({ name: m.Title, shape: "poster", pal: PAL.poster, title: m.Title, cast: true,
      meta: [m_("", m.ReleaseDate ? m.ReleaseDate.slice(0, 4) : ""), m_("", m.MPAARating), m_("", m.RuntimeMinutes ? `${Math.floor(m.RuntimeMinutes / 60)}h ${m.RuntimeMinutes % 60}m` : ""), m_("IMDb", m.IMDBRating), m_("", `${m.phase} · ${m.saga}`)] })}
    <section class="mb-sec"><h2>Cast <small>${m.cast.length} credits</small></h2>${castRail(m.cast)}</section>
    <section class="mb-sec"><h2>Box office and reception</h2><dl class="facts">
      <div><dt>Worldwide gross</dt><dd>${money(m.WorldwideGrossUSD)}</dd></div><div><dt>Domestic gross</dt><dd>${money(m.DomesticGrossUSD)}</dd></div>
      <div><dt>Opening weekend</dt><dd>${money(m.OpeningWeekendDomesticUSD)}</dd></div><div><dt>Budget</dt><dd>${money(m.BudgetMinUSD)}${m.BudgetMaxUSD !== m.BudgetMinUSD ? "–" + money(m.BudgetMaxUSD) : ""}</dd></div>
      <div><dt>Rotten Tomatoes</dt><dd>${m.RTCriticsPct ?? "—"}% / ${m.RTAudiencePct ?? "—"}%</dd></div><div><dt>Metacritic</dt><dd>${m.MetacriticScore ?? "—"}</dd></div>
      <div><dt>CinemaScore</dt><dd>${esc(m.CinemaScore || "—")}</dd></div><div><dt>Infinity Stones</dt><dd style="font-size:20px">${esc(m.stones.join(", ") || "None")}</dd></div></dl></section>
    ${billing(m.crew)}${drawer(r, m, true)}`;
  }
  function episode(r, e) {
    return `${hero({ name: e.Title, shape: "still", pal: PAL.still, title: e.Title || "Untitled episode", cast: true,
      meta: [`<span>${P.esc(e.seriesTitle)}</span>`, m_("Season", e.SeasonNumber), m_("Episode", e.EpisodeNumber), m_("", e.ReleaseYear), m_("", e.RuntimeMinutes ? e.RuntimeMinutes + " min" : ""), m_("IMDb", e.IMDBRating)] })}
    <section class="mb-sec eps"><h2>Season ${e.SeasonNumber} <small>${e.seasonEpisodes.length} episodes</small></h2><div class="rail wide">${e.seasonEpisodes.map((x) => {
      const inner = `${img(x.title || "Episode " + x.num, "still", PAL.still)}<span class="n">${x.num}. ${esc(x.title || "Untitled")}</span>`;
      return `<div class="card${x.id === e.EpisodeID ? " cur" : ""}">${P.record("episode", x.id) && x.id !== e.EpisodeID ? P.link("episode", x.id, inner) : inner}</div>`; }).join("")}</div></section>
    <section class="mb-sec"><h2>Cast <small>${e.cast.length} credits</small></h2>${castRail(e.cast)}</section>
    ${billing(e.crew)}${drawer(r, e, true)}`;
  }
  function browse(r) {
    const rows = P.browseRows(r), shown = rows.slice(0, r.n);
    const seg = (v, l) => `<button data-filter="${v}" aria-pressed="${r.filter === v}">${l}</button>`;
    return `${nav()}<section class="mb-sec" style="padding-top:var(--below-nav)"><h1 class="mb-title" style="font-size:96px">People</h1>
      <input class="mb-search" data-q type="search" value="${esc(r.q)}" placeholder="Search ${P.D.personIndex.length} people" aria-label="Search people">
      <span class="seg">${seg("all", "Everyone")}${seg("cast", "Cast")}${seg("crew", "Crew")}</span> <span style="color:#b9aaa7;margin-left:10px">${rows.length} found</span></section>
      <section class="mb-sec"><div class="wall">${shown.map((p) => `<div class="card">${img(p.name, "portrait", PAL.person)}<span class="n">${personLink(p.id, p.name)}</span><span class="s">${p.castCount} cast · ${p.crewCount} crew</span></div>`).join("")}</div>
      ${rows.length > shown.length ? `<p style="text-align:center;margin:30px"><button class="mb-btn ghost" data-more>Show more</button></p>` : ""}</section>`;
  }

  // Wrap a .rail in carousel chrome: prev/next arrows that page by one visible width, edge fades, and position dots.
  function carousel(rail) {
    const wrap = document.createElement("div");
    wrap.className = "carousel";
    rail.replaceWith(wrap);
    wrap.innerHTML = `<button class="car-btn prev" aria-label="Previous">‹</button><button class="car-btn next" aria-label="Next">›</button><div class="car-dots"></div>`;
    wrap.insertBefore(rail, wrap.querySelector(".car-dots"));
    const prev = wrap.querySelector(".prev"), next = wrap.querySelector(".next"), dots = wrap.querySelector(".car-dots");
    const pageW = () => Math.max(1, rail.clientWidth - 40);
    const pages = () => { const max = rail.scrollWidth - rail.clientWidth; return max <= 2 ? 1 : 1 + Math.ceil(max / pageW()); };
    const go = (x) => rail.scrollTo({ left: x });
    prev.onclick = () => go(rail.scrollLeft - pageW());
    next.onclick = () => go(rail.scrollLeft + pageW());
    function update() {
      const max = rail.scrollWidth - rail.clientWidth, n = pages();
      const atStart = rail.scrollLeft <= 2, atEnd = rail.scrollLeft >= max - 2;
      prev.disabled = atStart; next.disabled = atEnd;
      wrap.classList.toggle("at-start", atStart); wrap.classList.toggle("at-end", atEnd);
      const cur = atEnd ? n - 1 : Math.round(rail.scrollLeft / pageW());
      if (dots.children.length !== (n > 1 ? n : 0)) {
        dots.innerHTML = n > 1 ? Array.from({ length: n }, (_, i) => `<button aria-label="Page ${i + 1} of ${n}"></button>`).join("") : "";
        [...dots.children].forEach((d, i) => (d.onclick = () => go(Math.min(i * pageW(), max))));
      }
      [...dots.children].forEach((d, i) => d.setAttribute("aria-current", String(i === cur)));
    }
    rail.addEventListener("scroll", update, { passive: true });
    new ResizeObserver(update).observe(rail);
    // On an episode page, start the season carousel at the current episode.
    const cur = rail.querySelector(".cur");
    if (cur) rail.scrollLeft = Math.max(0, cur.offsetLeft - rail.offsetLeft - 40);
    update();
  }

  P.register("B", {
    render(r, rec) { return { person, character, movie, episode, browse }[r.page](r, rec); },
    missing(r) { return `${nav()}<section class="mb-sec" style="padding-top:var(--below-nav)"><h1 class="mb-title">Not showing</h1><p class="mb-lede">This ${esc(r.page)} isn't in the prototype's data slice. Pick a page from the bar below.</p></section>`; },
    wire(root, r, rec) {
      root.querySelectorAll(".rail").forEach(carousel);
      const open = (pane) => {
        document.body.classList.add("open");
        root.querySelectorAll("[data-pane]").forEach((p) => (p.hidden = p.dataset.pane !== pane));
        root.querySelector("[data-dtitle]").textContent = pane === "cast" ? "Manage cast" : "Edit details";
        root.querySelector("[data-foot]").hidden = pane === "cast";
        setTimeout(() => root.querySelector(`[data-pane=${pane}] input, [data-pane=${pane}] textarea`)?.focus(), 50);
        P._bOpen = pane;
      };
      const close = () => { document.body.classList.remove("open"); P._bOpen = null; };
      document.body.classList.remove("open");
      if (P._bOpen && root.querySelector(`[data-pane=${P._bOpen}]`)) { document.body.classList.add("open"); open(P._bOpen); }
      root.querySelectorAll("[data-open]").forEach((b) => (b.onclick = () => open(b.dataset.open)));
      root.querySelectorAll("[data-close]").forEach((b) => (b.onclick = close));
      root.onkeydown = (e) => { if (e.key === "Escape" && document.body.classList.contains("open")) close(); };
      const save = root.querySelector("[data-save]");
      if (save) save.onclick = () => { P.saveFields(r.page, r.id, root.querySelector("[data-pane=details]")); close(); P.rerender(); };
      root.querySelectorAll("[data-remove]").forEach((b) => (b.onclick = () => { P.removeCastCredit(r.page, r.id, +b.dataset.remove); P.rerender(); }));
      const add = root.querySelector("[data-pane=cast]");
      if (add) add.querySelector("[data-add-btn]").onclick = () => {
        const [pi, ci] = add.querySelectorAll(".pk-input");
        const err = P.addCastCredit(r.page, r.id, +pi.dataset.value, +ci.dataset.value, add.querySelector("[data-voice]").checked);
        if (err) { const el = add.querySelector("[data-err]"); el.textContent = err; el.hidden = false; } else P.rerender();
      };
      const q = root.querySelector("[data-q]");
      if (q) {
        q.oninput = () => { history.replaceState(null, "", P.href({ q: q.value, n: 60 })); P.rerender(); const nq = document.querySelector("[data-q]"); nq.focus(); nq.setSelectionRange(nq.value.length, nq.value.length); };
        root.querySelectorAll("[data-filter]").forEach((b) => (b.onclick = () => P.go({ filter: b.dataset.filter, n: 60 }, true)));
        const more = root.querySelector("[data-more]"); if (more) more.onclick = () => { history.replaceState(null, "", P.href({ n: r.n + 60 })); P.rerender(); };
      }
    },
  });
})();

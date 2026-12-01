// PROTOTYPE, throw away. Shared plumbing for the theme prototype:
// router (?variant=&page=&id=&mode=), in-memory edits, type-to-search picker,
// placeholder images, and the floating variant switcher. No persistence.
(function () {
  const D = window.DATA;
  const VARIANTS = { A: "Comic book · inline edit", B: "Movie · drawer edit", C: "Marvel-inspired · edit page" };
  const PAGES = [
    { label: "Person: Robert Downey Jr.", page: "person", id: 1 },
    { label: "Person: Jon Favreau (cast + crew)", page: "person", id: 37 },
    { label: "Character: Iron Man", page: "character", id: 1 },
    { label: "Movie: Avengers: Endgame", page: "movie", id: 10 },
    { label: "Episode: AoS S1E1", page: "episode", id: 1 },
    { label: "Browse people", page: "browse" },
  ];
  const edits = []; // log of in-memory edits, surfaced in the switcher

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function route() {
    const p = new URLSearchParams(location.search);
    return {
      variant: VARIANTS[p.get("variant")] ? p.get("variant") : "A",
      page: p.get("page") || "person",
      id: p.get("id") ? Number(p.get("id")) : 1,
      mode: p.get("mode") || "view",
      q: p.get("q") || "",
      filter: p.get("filter") || "all",
      sort: p.get("sort") || "credits",
      n: Number(p.get("n") || 60),
    };
  }
  function href(changes) {
    const r = { ...route(), ...changes };
    const p = new URLSearchParams();
    p.set("variant", r.variant);
    p.set("page", r.page);
    if (r.page !== "browse") p.set("id", r.id);
    if (r.mode !== "view") p.set("mode", r.mode);
    if (r.page === "browse") {
      if (r.q) p.set("q", r.q);
      if (r.filter !== "all") p.set("filter", r.filter);
      if (r.sort !== "credits") p.set("sort", r.sort);
      if (r.n !== 60) p.set("n", r.n);
    }
    return "?" + p.toString();
  }
  // Links that keep the variant; a leading reset of mode/browse params when changing page.
  const link = (page, id, text, cls = "") =>
    `<a data-nav class="${cls}" href="${href({ page, id, mode: "view", q: "", filter: "all", sort: "credits", n: 60 })}">${text}</a>`;
  function go(changes, replace) {
    history[replace ? "replaceState" : "pushState"](null, "", href(changes));
    render();
  }

  function record(page, id) {
    const table = { person: D.people, character: D.characters, movie: D.movies, episode: D.episodes }[page];
    return table ? table[id] : null;
  }
  function logEdit(text) {
    edits.push(text);
    renderSwitcher();
  }

  // ---- placeholder images: SVG data URIs, tinted per variant -------------------
  const initials = (name) =>
    String(name || "?").replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
  const SHAPES = { portrait: [200, 300], poster: [200, 300], still: [320, 180], square: [240, 240] };
  function placeholder(name, shape, pal) {
    const [w, h] = SHAPES[shape] || SHAPES.portrait;
    const { bg = "#ccc", fg = "#333", accent = "#999", font = "sans-serif" } = pal || {};
    const silhouette =
      shape === "portrait" || shape === "square"
        ? `<circle cx="${w / 2}" cy="${h * 0.38}" r="${w * 0.2}" fill="${accent}"/><path d="M${w * 0.15} ${h} Q${w / 2} ${h * 0.5} ${w * 0.85} ${h} Z" fill="${accent}"/>`
        : `<rect x="${w * 0.08}" y="${h * 0.08}" width="${w * 0.84}" height="${h * 0.84}" fill="none" stroke="${accent}" stroke-width="3" stroke-dasharray="8 6"/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="${bg}"/>${silhouette}<text x="50%" y="${shape === "still" ? 56 : 86}%" text-anchor="middle" font-family="${font}" font-size="${Math.round(w / 6)}" font-weight="700" fill="${fg}">${esc(initials(name))}</text></svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }
  const img = (name, shape, pal, cls = "") =>
    `<img class="${cls}" src="${placeholder(name, shape, pal)}" alt="Placeholder image for ${esc(name)}" loading="lazy">`;

  // ---- type-to-search picker ---------------------------------------------------
  // Markup: picker("person"|"character", "Search people"). Value lands in input.dataset.value.
  function picker(source, label, cls = "") {
    return `<div class="pk ${cls}" data-source="${source}">
      <input class="pk-input" type="text" autocomplete="off" role="combobox" aria-expanded="false" aria-label="${esc(label)}" placeholder="${esc(label)}">
      <ul class="pk-list" role="listbox" hidden></ul></div>`;
  }
  function wirePickers(root) {
    root.querySelectorAll(".pk").forEach((pk) => {
      const input = pk.querySelector(".pk-input"), list = pk.querySelector(".pk-list");
      const src = pk.dataset.source === "person" ? D.personIndex : D.characterIndex;
      let active = 0, matches = [];
      const close = () => { list.hidden = true; input.setAttribute("aria-expanded", "false"); };
      const choose = (m) => { input.value = m.name; input.dataset.value = m.id; close(); pk.dispatchEvent(new CustomEvent("pick", { detail: m, bubbles: true })); };
      const show = () => {
        const t = input.value.trim().toLowerCase();
        delete input.dataset.value;
        if (!t) return close();
        const starts = [], contains = [];
        for (const m of src) {
          const n = m.name.toLowerCase();
          if (n.startsWith(t)) starts.push(m); else if (n.includes(t) || (m.realName || "").toLowerCase().includes(t)) contains.push(m);
          if (starts.length >= 50) break;
        }
        matches = starts.concat(contains).slice(0, 50);
        active = 0;
        list.innerHTML = matches.length
          ? matches.map((m, i) => `<li role="option" class="pk-opt${i === 0 ? " on" : ""}" data-i="${i}"><b>${esc(m.name)}</b>${m.realName ? ` <small>${esc(m.realName)}</small>` : m.castCount != null ? ` <small>${m.castCount} cast · ${m.crewCount} crew</small>` : ""}</li>`).join("")
          : `<li class="pk-empty">No match. Check the spelling, or add a new ${pk.dataset.source} first.</li>`;
        list.hidden = false; input.setAttribute("aria-expanded", "true");
      };
      input.addEventListener("input", show);
      input.addEventListener("keydown", (e) => {
        if (list.hidden || !matches.length) return;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          active = (active + (e.key === "ArrowDown" ? 1 : matches.length - 1)) % matches.length;
          list.querySelectorAll(".pk-opt").forEach((li, i) => li.classList.toggle("on", i === active));
          list.querySelector(".pk-opt.on")?.scrollIntoView({ block: "nearest" });
        } else if (e.key === "Enter") { e.preventDefault(); choose(matches[active]); }
        else if (e.key === "Escape") close();
      });
      list.addEventListener("mousedown", (e) => { const li = e.target.closest(".pk-opt"); if (li) { e.preventDefault(); choose(matches[+li.dataset.i]); } });
      input.addEventListener("blur", () => setTimeout(close, 100));
    });
  }

  // ---- in-memory mutations shared by every variant -----------------------------
  function addCastCredit(page, id, personId, characterId, isVoice) {
    const rec = record(page, id);
    const p = D.personIndex.find((x) => x.id === personId), c = D.characterIndex.find((x) => x.id === characterId);
    if (!rec || !p || !c) return "Pick both a person and a character from the lists.";
    if (rec.cast.some((r) => r.personId === personId && r.characterId === characterId)) return `${p.name} is already credited as ${c.name} here.`;
    rec.cast.push({ personId, person: p.name, characterId, character: c.name, isVoice: isVoice ? 1 : 0, isNew: true });
    logEdit(`Added cast credit: ${p.name} as ${c.name} (${page} ${id})`);
    return null;
  }
  function removeCastCredit(page, id, idx) {
    const rec = record(page, id), r = rec.cast[idx];
    rec.cast.splice(idx, 1);
    logEdit(`Removed cast credit: ${r.person} as ${r.character} (${page} ${id})`);
  }
  function setField(page, id, field, value) {
    const rec = record(page, id);
    const old = rec[field];
    if (String(old ?? "") === String(value ?? "")) return;
    rec[field] = value === "" ? null : typeof old === "number" && !isNaN(+value) ? +value : value;
    logEdit(`${field}: “${old ?? "—"}” → “${value || "—"}” (${page} ${id})`);
  }

  // ---- formatting helpers ----------------------------------------------------
  const money = (n) => (n == null ? "—" : "$" + (n >= 1e9 ? (n / 1e9).toFixed(2) + "B" : (n / 1e6).toFixed(0) + "M"));
  const fmtDate = (s) => (s ? new Date(s + "T00:00:00").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) : null);
  const kindLabel = { movie: "Movie", series: "Series", episode: "Episode" };
  // Credits link to a record only when the prototype has it; otherwise plain text.
  function titleLink(kind, id, text, cls) {
    const page = kind === "movie" ? "movie" : kind === "episode" ? "episode" : null;
    return page && record(page, id) ? link(page, id, esc(text), cls) : `<span class="${cls || ""}">${esc(text)}</span>`;
  }
  const personLink = (id, name, cls) => (D.people[id] ? link("person", id, esc(name), cls) : `<span class="${cls || ""}">${esc(name)}</span>`);
  const charLink = (id, name, cls) => (D.characters[id] ? link("character", id, esc(name), cls) : `<span class="${cls || ""}">${esc(name)}</span>`);

  function browseRows(r) {
    let rows = D.personIndex;
    if (r.filter === "cast") rows = rows.filter((p) => p.castCount > 0);
    if (r.filter === "crew") rows = rows.filter((p) => p.crewCount > 0);
    if (r.q) rows = rows.filter((p) => p.name.toLowerCase().includes(r.q.toLowerCase()));
    if (r.sort === "name") rows = [...rows].sort((a, b) => a.name.localeCompare(b.name));
    return rows;
  }

  // ---- switcher -------------------------------------------------------------
  function renderSwitcher() {
    const r = route(), keys = Object.keys(VARIANTS);
    let bar = document.getElementById("proto-bar");
    if (!bar) { bar = document.createElement("div"); bar.id = "proto-bar"; document.body.appendChild(bar); }
    const cur = PAGES.findIndex((p) => p.page === r.page && (p.page === "browse" || p.id === r.id));
    bar.innerHTML = `
      <div class="pb-row">
        <button data-step="-1" aria-label="Previous variant">◀</button>
        <span class="pb-label"><b>${r.variant}</b> ${esc(VARIANTS[r.variant])}</span>
        <button data-step="1" aria-label="Next variant">▶</button>
        <select aria-label="Prototype page">${PAGES.map((p, i) => `<option value="${i}"${i === cur ? " selected" : ""}>${esc(p.label)}</option>`).join("")}${cur < 0 ? "<option selected>(other)</option>" : ""}</select>
        <button data-log aria-expanded="false">${edits.length} in-memory edit${edits.length === 1 ? "" : "s"}</button>
      </div>
      <ol class="pb-log" hidden>${edits.map((e) => `<li>${esc(e)}</li>`).join("") || "<li>No edits yet. Edits live in memory and vanish on reload.</li>"}</ol>`;
    bar.querySelectorAll("[data-step]").forEach((b) => b.onclick = () => step(+b.dataset.step));
    bar.querySelector("select").onchange = (e) => { const p = PAGES[e.target.value]; if (p) go({ page: p.page, id: p.id || 1, mode: "view", q: "", filter: "all", sort: "credits", n: 60 }); };
    bar.querySelector("[data-log]").onclick = (e) => { const log = bar.querySelector(".pb-log"); log.hidden = !log.hidden; e.target.setAttribute("aria-expanded", String(!log.hidden)); };
    function step(d) { const i = keys.indexOf(r.variant); go({ variant: keys[(i + d + keys.length) % keys.length] }, true); }
  }
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea, select, [contenteditable]")) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") document.querySelector(`#proto-bar [data-step="${e.key === "ArrowLeft" ? -1 : 1}"]`)?.click();
  });
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-nav]");
    if (!a || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    history.pushState(null, "", a.getAttribute("href"));
    render();
  });
  window.addEventListener("popstate", render);

  // ---- render loop ----------------------------------------------------------
  const variants = {};
  function render(opts) {
    const r = route();
    const v = variants[r.variant];
    document.documentElement.dataset.variant = r.variant;
    document.title = `Prototype ${r.variant}: ${r.page}`;
    const app = document.getElementById("app");
    const rec = r.page === "browse" ? true : record(r.page, r.id);
    app.innerHTML = rec ? v.render(r, rec) : v.missing(r);
    wirePickers(app);
    v.wire && v.wire(app, r, rec);
    renderSwitcher();
    if (!(opts && opts.keepScroll)) window.scrollTo(0, 0);
  }

  // Editable scalar fields per record type: [column, label, input type].
  const FIELDS = {
    person: [["PersonName", "Name", "text"], ["BirthName", "Birth name", "text"], ["BirthDate", "Born", "date"], ["BirthPlace", "Birthplace", "text"], ["DeathDate", "Died", "date"], ["IMDbID", "IMDb ID", "text"]],
    character: [["CharacterName", "Name", "text"], ["RealName", "Real name", "text"], ["Description", "Description", "textarea"]],
    movie: [["Title", "Title", "text"], ["ReleaseDate", "Release date", "date"], ["RuntimeMinutes", "Runtime (minutes)", "number"], ["MPAARating", "MPAA rating", "text"], ["IMDBRating", "IMDb rating", "number"], ["WorldwideGrossUSD", "Worldwide gross (USD)", "number"], ["RTCriticsPct", "Rotten Tomatoes critics %", "number"]],
    episode: [["Title", "Title", "text"], ["ReleaseYear", "Year", "number"], ["RuntimeMinutes", "Runtime (minutes)", "number"], ["IMDBRating", "IMDb rating", "number"]],
  };
  function fieldInputs(page, rec, cls = "") {
    return FIELDS[page].map(([f, label, type]) => {
      const v = esc(rec[f] ?? "");
      const input = type === "textarea" ? `<textarea name="${f}" rows="5">${v}</textarea>` : `<input name="${f}" type="${type}" value="${v}"${type === "number" ? ' step="any"' : ""}>`;
      return `<label class="${cls}"><span>${label}</span>${input}</label>`;
    }).join("");
  }
  function saveFields(page, id, form) {
    FIELDS[page].forEach(([f]) => { const el = form.elements[f]; if (el) setField(page, id, f, el.value.trim()); });
  }

  window.P = {
    FIELDS, fieldInputs, saveFields,
    D, esc, route, href, link, go, render, rerender: () => render({ keepScroll: true }), record, img, placeholder, picker, addCastCredit, removeCastCredit, setField,
    money, fmtDate, kindLabel, titleLink, personLink, charLink, browseRows, logEdit,
    register: (key, impl) => (variants[key] = impl),
  };
})();

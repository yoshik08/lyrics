/* find.js: search a song, read the words. No account needed.
   Following along is a plain stopwatch: press it when the song starts, or tap the line you hear. */
(() => {
  const $ = (id) => document.getElementById(id), body = document.body, q = $("q");
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window */ } };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const json = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
  const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const known = new Map(); // songs seen in a list, so opening one needs no lookup
  let ask = 0;             // only the latest search or song may draw

  /* ---------- songs ---------- */
  const shape = (t) => ({ id: t.trackId, title: t.trackName, artist: t.artistName, album: t.collectionName || "", art: (t.artworkUrl100 || "").replace("100x100bb", "600x600bb"), duration: Math.round((t.trackTimeMillis || 0) / 1000) });
  async function search(term) {
    let songs;
    try { songs = (await json("https://itunes.apple.com/search?entity=song&limit=25&term=" + encodeURIComponent(term))).results.map(shape); }
    catch { songs = (await json("api/search?q=" + encodeURIComponent(term))).songs; }
    const seen = new Set();
    return songs.filter((s) => { const k = (s.title + "|" + s.artist).toLowerCase(); if (!s.title || seen.has(k)) return false; seen.add(k); return true; });
  }
  const small = (s, n) => (s.art || "").replace(/\d+x\d+bb/, `${n}x${n}bb`);
  function link(s, inside) {
    known.set(String(s.id), { ...known.get(String(s.id)), ...s });
    const a = el("a"); a.href = "?song=" + s.id; const img = el("img"); img.alt = ""; img.loading = "lazy"; img.src = small(s, inside ? 120 : 300);
    const t = el("div"); t.append(el("b", "", s.title), el("span", "", s.artist)); a.append(img, t);
    if (inside && s.duration) a.append(el("time", "", mmss(s.duration)));
    return a;
  }

  /* ---------- pages ---------- */
  function route() {
    const p = new URLSearchParams(location.search), id = p.get("song"), term = (p.get("q") || "").trim();
    stop();
    body.classList.toggle("reading", !!id); body.classList.toggle("busy", !id && !!term);
    $("find").hidden = !!id; $("song").hidden = !id;
    if (id) return openSong(id);
    if (document.activeElement !== q) q.value = term;
    document.title = term ? `${term} · Lyrics` : "Lyrics";
    if (term) return results(term);
    ask += 1; $("say").textContent = ""; $("list").textContent = ""; home();
  }
  function go(url, replace) { history[replace ? "replaceState" : "pushState"](null, "", url); if (!replace) scrollTo(0, 0); route(); }

  async function home() {
    const old = load("lyRecent", []);
    $("recentBox").hidden = !old.length; $("recent").replaceChildren(...old.map((s) => link(s)));
    $("topBox").hidden = !$("top").children.length;
    if ($("top").children.length) return;
    try { $("top").replaceChildren(...(await json("api/search?top=1")).songs.map((s) => link(s))); $("topBox").hidden = !body.classList.contains("home") || body.classList.contains("busy"); } catch { /* the search still works */ }
  }
  async function results(term) {
    const me = ++ask; $("recentBox").hidden = $("topBox").hidden = true;
    try {
      const songs = await search(term); if (me !== ask) return;
      $("list").replaceChildren(...songs.map((s) => { const li = el("li"); li.append(link(s, true)); return li; }));
      $("say").textContent = songs.length ? "" : `Nothing found for “${term}”. Try the artist’s name as well.`;
    } catch { if (me === ask) { $("list").textContent = ""; $("say").textContent = "The search did not answer. Try again in a moment."; } }
  }

  /* ---------- one song ---------- */
  let lines = [], timed = false, song = null;
  const words = $("words");
  const key = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  function note(text) { words.className = "words"; words.replaceChildren(el("p", "note", text)); }

  async function openSong(id) {
    const me = ++ask; q.value = ""; q.blur();
    let s = known.get(id);
    $("acts").hidden = true; $("tip").textContent = ""; $("art").removeAttribute("src"); $("title").textContent = $("artist").textContent = "";
    words.className = "words wait"; words.replaceChildren(...[62, 78, 55, 0, 70, 48, 66].map((w) => { const x = el("span"); x.style.width = w + "%"; return x; }));
    const head = (x) => { $("title").textContent = x.title; $("artist").textContent = x.artist; $("art").src = small(x, 600); document.title = `${x.title}, ${x.artist} · Lyrics`; tint(small(x, 100)); };
    if (s) head(s);
    try { if (!s || !s.duration) { s = (await json("api/search?id=" + encodeURIComponent(id))).songs[0] || s; if (me !== ask) return; if (s) head(s); } } catch { /* below */ }
    if (me !== ask) return;
    if (!s) return note("This song could not be opened. Search for it above.");
    song = s; known.set(id, s);
    let d;
    try { d = await json(`api/lyrics?v=3&mode=line&apple=${s.id}&artist=${encodeURIComponent(s.artist)}&title=${encodeURIComponent(s.title)}&duration=${s.duration || 0}`); }
    catch { if (me === ask) note("The lyrics did not load. Refresh to try again."); return; }
    if (me !== ask) return;
    show(d);
    if (lines.length) store("lyRecent", [{ id: s.id, title: s.title, artist: s.artist, art: s.art, duration: s.duration }, ...load("lyRecent", []).filter((x) => x.id !== s.id)].slice(0, 12));
  }

  // verses: where the written lyrics leave a blank line, or, without those, where the singer pauses
  function show(d) {
    timed = !!(d.lines && d.lines.length); lines = [];
    const text = String(d.text || d.plain || "").split(/\r?\n/).map((t) => t.trim());
    if (timed) {
      const starts = new Set(); let blank = false, at = 0;
      text.forEach((t) => { if (!t) { blank = true; return; } const k = key(t); for (let i = at; i < Math.min(at + 4, d.lines.length); i++) if (key(d.lines[i].text) === k) { if (blank) starts.add(i); at = i + 1; break; } blank = false; });
      const late = { apple: 0, lrclib: 40, netease: 120 }[d.source] ?? 90; // how far each source runs behind the singer, measured
      lines = d.lines.map((l, i) => ({ t: Math.max(0, l.time - late), text: l.text, gap: i > 0 && (starts.size ? starts.has(i) : l.time - d.lines[i - 1].time > 7500) }));
    } else { let blank = false; text.forEach((t) => { if (!t) { blank = true; return; } lines.push({ text: t, gap: blank && lines.length > 0 }); blank = false; }); }
    if (!lines.length) return note("No lyrics for this one yet. It may be instrumental, or too new.");
    words.className = "words" + (timed ? " timed" : "");
    lines.forEach((l) => { l.e = el("p", l.gap ? "gap" : "", l.text); }); words.replaceChildren(...lines.map((l) => l.e));
    $("acts").hidden = false; $("play").hidden = !timed; $("tip").textContent = timed ? "Press it when the song starts, or tap the line you hear." : "";
  }

  function tint(src) {
    const img = new Image(); img.crossOrigin = "anonymous";
    img.onload = () => { try { const c = el("canvas"); c.width = c.height = 8; const g = c.getContext("2d"); g.drawImage(img, 0, 0, 8, 8); const p = g.getImageData(0, 0, 8, 8).data; let best = [70, 70, 80], top = -1; for (let i = 0; i < p.length; i += 4) { const a = Math.max(p[i], p[i + 1], p[i + 2]), b = Math.min(p[i], p[i + 1], p[i + 2]); if (a - b > top) { top = a - b; best = [p[i], p[i + 1], p[i + 2]]; } } $("glow").style.setProperty("--c", best.join(" ")); } catch { /* keep the last colour */ } };
    img.src = src;
  }

  /* ---------- follow along ---------- */
  let started = 0, held = 0, playing = false, now = -1, timer = 0, handsAt = 0;
  const pos = () => playing ? performance.now() - started : held;
  function mark(force) {
    const t = pos(); let i = -1; while (i + 1 < lines.length && lines[i + 1].t <= t) i += 1;
    if (i !== now) { lines[now]?.e.classList.remove("now"); lines[i]?.e.classList.add("now"); now = i; force = true; }
    if (force && i >= 0 && performance.now() - handsAt > 2600) { const r = lines[i].e.getBoundingClientRect(); scrollTo({ top: scrollY + r.top - innerHeight * .4 + r.height / 2, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }
    clearTimeout(timer); if (!playing) return;
    if (i + 1 < lines.length) timer = setTimeout(mark, Math.max(16, lines[i + 1].t - pos())); else timer = setTimeout(stop, 6000);
  }
  function paint() { const b = $("play"); b.setAttribute("aria-pressed", String(playing)); b.textContent = playing ? "Pause" : held ? "Carry on" : "Follow along"; body.classList.toggle("on-now", playing); }
  function start(t) { held = t; started = performance.now() - t; playing = true; handsAt = 0; words.classList.add("on"); paint(); mark(true); }
  function pause() { held = pos(); playing = false; clearTimeout(timer); paint(); }
  function stop() { playing = false; held = 0; clearTimeout(timer); lines[now]?.e.classList.remove("now"); now = -1; words.classList.remove("on"); paint(); }
  $("play").addEventListener("click", () => playing ? pause() : start(held));
  words.addEventListener("click", (e) => { if (!timed || String(getSelection())) return; const i = lines.findIndex((l) => l.e === e.target); if (i >= 0) start(lines[i].t); });
  ["wheel", "touchmove"].forEach((n) => addEventListener(n, () => { handsAt = performance.now(); }, { passive: true }));
  document.addEventListener("visibilitychange", () => { if (!document.hidden && playing) mark(true); });

  /* ---------- hands ---------- */
  $("copy").addEventListener("click", async () => {
    const b = $("copy"); try { await navigator.clipboard.writeText(`${song.title}\n${song.artist}\n\n` + lines.map((l) => (l.gap ? "\n" : "") + l.text).join("\n")); b.textContent = "Copied"; } catch { b.textContent = "Could not copy"; }
    setTimeout(() => { b.textContent = "Copy"; }, 1600);
  });
  let size = load("lySize", 1); const resize = (d) => { size = Math.min(1.6, Math.max(.6, Math.round((size + d) * 10) / 10)); document.documentElement.style.setProperty("--size", size); store("lySize", size); };
  $("less").addEventListener("click", () => resize(-.1)); $("more").addEventListener("click", () => resize(.1)); resize(0);

  let typing = 0;
  const run = () => { clearTimeout(typing); const t = q.value.trim(), p = new URLSearchParams(location.search); if ((p.get("q") || "") === t && !p.get("song")) return; if (!t && p.get("song")) return; go(t ? "?q=" + encodeURIComponent(t) : "./", !!p.get("q")); };
  q.addEventListener("input", () => { clearTimeout(typing); typing = setTimeout(run, 380); });
  $("form").addEventListener("submit", (e) => { e.preventDefault(); run(); q.blur(); });
  document.addEventListener("click", (e) => { const a = e.target.closest("a"); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; const h = a.getAttribute("href"); if (h === "./" || h.startsWith("?song=")) { e.preventDefault(); clearTimeout(typing); if (h === "./") q.value = ""; go(h); } });
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "/" && document.activeElement !== q) { e.preventDefault(); q.focus(); q.select(); }
    else if (e.key === " " && body.classList.contains("reading") && timed && !/^(INPUT|BUTTON|A)$/.test(document.activeElement.tagName)) { e.preventDefault(); $("play").click(); }
  });
  addEventListener("popstate", route);

  // already connected: the button goes straight to what is playing
  json("api/auth/status").then((s) => { if (s.loggedIn) { $("spot").href = "live.html"; $("spot").lastElementChild.textContent = "Now playing"; } }).catch(() => {});
  route(); if (body.classList.contains("home") && !location.search && matchMedia("(hover: hover)").matches) q.focus();
})();

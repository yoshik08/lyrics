/* ui.js: the room around the words. Which style, size, font and colour; the panels; and the made-up song that plays
   until somebody signs in. The clock and the lyrics themselves are script.js. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, app = $("lyricsOverlay"), root = document.documentElement, LIST = lyStyles.LIST;
  var mem = {}; try { mem = JSON.parse(localStorage.getItem("lyLook") || "{}"); } catch (e) {}
  var INK = { lyric: "#ffffff", highlight: "#ff3d8b", secondary: "#d6906c" };
  var look = { style: mem.style || "wall", size: mem.size || 100, font: mem.font || "bricolage", match: mem.match !== false, ink: Object.assign({}, INK, mem.ink) }, cover = null, demo = true, whole = false;
  function keep() { try { localStorage.setItem("lyLook", JSON.stringify(look)); } catch (e) {} }
  var still = matchMedia("(prefers-reduced-motion: reduce)");
  var FONTS = { bricolage: ["Bricolage", '"Bricolage Grotesque"', '"wdth" 88'], grotesk: ["Grotesk", "Text", "normal"], serif: ["Serif", '"Instrument Serif"', "normal"], round: ["Rounded", 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Nunito"', "normal"], mono: ["Mono", '"Geist Mono"', "normal"] };

  /* ---------- the demo song: invented, timed by hand ---------- */
  var SONG = [[700, 3500, "city lights are folding in the water"], [4500, 3000, "every window holds a little sun"], [8300, 3000, "we were never good at going home"], [12200, 3100, "so take the long way round with me"], [16300, 2700, "dance until the stars fall down"], [20000, 2900, "and tell me what the radio said"], [23900, 3200, "I heard your heart before the song"], [28200, 2600, "hold on to the light"], [31800, 3400, "the morning can wait its turn"]], LONG = 37000;
  var WORDS = []; SONG.forEach(function (l, li) { var w = l[2].split(" "), n = l[2].length + w.length, t = l[0]; w.forEach(function (x) { var d = l[1] * (x.length + 2) / n; WORDS.push({ start: Math.round(t), end: Math.round(t + d * 0.94), text: x, lineIdx: li }); t += d; }); });
  var ART = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#2a1150"/><stop offset=".62" stop-color="#ff3d8b"/><stop offset="1" stop-color="#ffb347"/></linearGradient></defs><path fill="url(#a)" d="M0 0h100v64H0z"/><circle cx="50" cy="50" r="19" fill="#ffe9b0"/><path fill="#1a0b33" d="M0 64h100v36H0z"/><path stroke="#ff8a5c" stroke-width="2.4" stroke-linecap="round" d="M33 70h34M38 76h24M30 82h40M42 88h16M46 94h8"/></svg>');

  var stage = null, demoAt = 0, demoOn = true, lastT = 0, snap = true;
  /* ---------- the look ---------- */
  function info(id) { return LIST.filter(function (s) { return s.id === id; })[0] || LIST[0]; }
  function name(id, note) { var s = info(id); $("styleN").textContent = s.name; $("styleL").textContent = note || s.line; }
  function colours() { var k = look.match && cover ? cover : look.ink; if (stage) stage.setColors(k); document.querySelectorAll(".inks input").forEach(function (i) { i.value = k[i.dataset.c]; i.disabled = look.match; i.parentNode.style.opacity = look.match ? .5 : 1; }); $("match").checked = look.match; }
  function paint() {
    var f = FONTS[look.font] || FONTS.bricolage; if (stage) { stage.setFont(f[1], f[2]); stage.setSize(look.size / 100); }
    root.style.setProperty("--face", f[1]); root.style.setProperty("--faceset", f[2]); $("size").value = look.size; $("sizeV").textContent = look.size + "%";
    document.querySelectorAll("#fonts button").forEach(function (b) { b.setAttribute("aria-checked", String(b.dataset.f === look.font)); }); colours(); fs();
  }
  function fs() { root.style.setProperty("--fs", Math.max(38, Math.min(170, innerWidth * (innerWidth < 700 ? .118 : .105), innerHeight * .16)) * look.size / 100 + "px"); }
  function pick(id, own) {
    look.style = id; if (own) keep(); name(id);
    if (demo) { $("lyricsClassicView").style.display = id === "lines" ? "" : "none"; $("lyricsKaraokeView").style.display = id === "lines" ? "none" : ""; if (id === "lines") lines(); }
    if (id !== "lines" && stage) { stage.setStyle(whole && !demo ? "wall" : id); snap = true; }
    if (!demo && window.LY) LY.words(id !== "lines");
  }
  function go(d) { var i = LIST.findIndex(function (s) { return s.id === look.style; }); pick(LIST[(i + d + LIST.length) % LIST.length].id, true); }

  /* ---------- the demo runs here; once signed in, script.js drives ---------- */
  function lines() { var L = $("lyricsLines"); L.textContent = ""; SONG.forEach(function (l) { var d = document.createElement("div"); d.className = "lyr-line"; d.textContent = l[2]; L.appendChild(d); }); L.style.paddingBlock = L.clientHeight * .45 + "px"; }
  function icons() { document.querySelector(".ic-play").style.display = demoOn ? "none" : ""; document.querySelector(".ic-pause").style.display = demoOn ? "" : "none"; }
  function mmss(t) { t = Math.floor(t / 1000); return Math.floor(t / 60) + ":" + ("0" + t % 60).slice(-2); }
  function tick(now) {
    if (!demo) return; requestAnimationFrame(tick); var dt = lastT ? Math.min(100, now - lastT) : 16; lastT = now; if (demoOn) demoAt += dt; if (demoAt > LONG) { demoAt = 0; snap = true; }
    if (look.style === "lines") { var k = -1; SONG.forEach(function (l, j) { if (demoAt >= l[0]) k = j; }); [].forEach.call($("lyricsLines").children, function (e, j) { var c = "lyr-line" + (j < k ? " past" : j === k ? " active" : ""); if (e.className !== c) { e.className = c; if (j === k) $("lyricsLines").scrollTo({ top: e.offsetTop - $("lyricsLines").clientHeight * .45 + e.offsetHeight / 2, behavior: "smooth" }); } }); }
    else stage.update(demoAt, dt, snap); snap = false;
    $("lyricsProg").style.width = demoAt / LONG * 100 + "%"; $("pbTime").textContent = mmss(demoAt) + " / " + mmss(LONG);
  }
  function setDemo(on) {
    demo = on; document.body.classList.toggle("demo", on); $("landingView").style.display = on ? "" : "none"; $("lyricsClose").hidden = on;
    if (on) { $("lyricsHint").textContent = ""; $("lyricsTitle").textContent = "Neon Shoreline"; $("lyricsTitle").removeAttribute("href"); $("lyricsArtist").textContent = "A made-up song"; $("lyricsArt").src = ART; $("lyricsBg").style.backgroundImage = ""; $("playbackControls").hidden = false; cover = { lyric: "#ffffff", highlight: "#ff4f93", secondary: "#ffb27a" }; light([272, 62, 34], [335, 75, 40]); stage.setWords(WORDS); snap = true; paint(); pick(look.style); lastT = 0; icons(); requestAnimationFrame(tick); }
    checks({}); }
  function light(a, b) { root.style.setProperty("--b1", a[0] + " " + a[1] + "% " + a[2] + "%"); root.style.setProperty("--b2", b[0] + " " + b[1] + "% " + b[2] + "%"); }

  /* ---------- status ---------- */
  var st = {}; function checks(n) { Object.assign(st, n); if (demo) st = {}; else if (n.song === false && !st.song) name(look.style); var m = { "s-in": !demo, "s-play": !!st.playing, "s-song": !!st.song, "s-word": !!st.word }; for (var k in m) $(k).classList.toggle("ok", m[k]); $("dot").className = demo ? "" : st.song ? "ok" : "mid"; }
  window.lyUI = {
    stage: function (s) { stage = s; }, demo: setDemo, checks: checks,
    get wantsWords() { return look.style !== "lines"; },
    isDemo: function () { return demo; }, demoSeek: function (ms) { demoAt = ms; snap = true; demoOn = true; icons(); },
    whole: function (on) { whole = on; },
    mode: function (words) { if (demo) return; if (!words) return name("lines"); if (whole) { stage.setStyle("wall"); name("wall", "This song has no word timing, so it goes line by line"); } else if (look.style !== "lines") { stage.setStyle(look.style); name(look.style); } },
    cover: function (c) { cover = c.ink; light(c.a, c.b); colours(); }
  };

  /* ---------- hands ---------- */
  var open = null; function panel(n) { document.querySelectorAll(".panel").forEach(function (p) { p.hidden = p.id !== "p-" + n; }); document.querySelectorAll("[data-panel]").forEach(function (b) { b.setAttribute("aria-expanded", String(b.dataset.panel === n)); }); open = n; }
  document.querySelectorAll("[data-panel]").forEach(function (b) { b.setAttribute("aria-expanded", "false"); b.addEventListener("click", function () { panel(open === b.dataset.panel ? null : b.dataset.panel); }); });
  document.addEventListener("pointerdown", function (e) { if (open && !e.target.closest(".panel, [data-panel]")) panel(null); });
  $("size").addEventListener("input", function () { look.size = +this.value; paint(); keep(); }); $("sizeR").addEventListener("click", function () { look.size = 100; paint(); keep(); });
  for (var f in FONTS) { var b = document.createElement("button"); b.type = "button"; b.dataset.f = f; b.textContent = FONTS[f][0]; b.setAttribute("role", "radio"); b.style.fontFamily = FONTS[f][1]; $("fonts").appendChild(b); }
  $("fonts").addEventListener("click", function (e) { var b = e.target.closest("[data-f]"); if (b) { look.font = b.dataset.f; paint(); keep(); snap = true; } });
  $("match").addEventListener("change", function () { look.match = this.checked; colours(); keep(); });
  document.querySelectorAll(".inks input").forEach(function (i) { i.addEventListener("input", function () { look.ink[i.dataset.c] = i.value; colours(); keep(); }); });
  $("inkR").addEventListener("click", function () { look.ink = Object.assign({}, INK); look.match = true; colours(); keep(); });
  $("prev").addEventListener("click", function () { go(-1); }); $("next").addEventListener("click", function () { go(1); });
  function full() { if (document.fullscreenElement) document.exitFullscreen(); else if (root.requestFullscreen) root.requestFullscreen().catch(function () {}); } $("fsBtn").addEventListener("click", full);
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(input|textarea)$/i.test(e.target.tagName) || $("sheet").open) return;
    if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); else if (e.key === "f" || e.key === "F") full(); else if (e.key === "Escape") panel(null); else if (e.key === " " && !/^(button|a)$/i.test(e.target.tagName)) { e.preventDefault(); $("pbPlay").click(); }
  });
  /* a sideways swipe over the words goes to the next style */
  var sx = null, sy; app.addEventListener("touchstart", function (e) { sx = e.target.closest(".bar, .panel, .deck, .plain") ? null : e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true }); app.addEventListener("touchend", function (e) { if (sx == null) return; var d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 70 && Math.abs(d) > 2 * Math.abs(e.changedTouches[0].clientY - sy)) go(d < 0 ? 1 : -1); }, { passive: true });
  $("seek").addEventListener("click", function (e) { var r = this.getBoundingClientRect(), p = (e.clientX - r.left) / r.width; if (demo) { demoAt = p * LONG; snap = true; } else if (window.LY) LY.seek(p); });
  ["pbPlay", "pbPrev", "pbNext"].forEach(function (id) { $(id).addEventListener("click", function () { if (!demo) return; if (id === "pbPlay") { demoOn = !demoOn; icons(); } else { demoAt = 0; snap = true; } }); });

  /* ---------- all styles: small stages, each playing the same song while the sheet is open ---------- */
  var minis = null;
  function sheet() {
    if (!minis) { minis = []; LIST.forEach(function (s) { var c = document.createElement("button"); c.type = "button"; c.className = "card"; c.dataset.id = s.id; c.innerHTML = '<div class="mini"><div></div></div><b></b><span class="d"></span>'; c.querySelector("b").textContent = s.name; c.querySelector(".d").textContent = s.line; $("grid").appendChild(c); var box = c.querySelector(".mini > div"); if (s.id === "lines") { box.className = "mini-l"; box.innerHTML = "<i>every window holds a little sun</i><i>we were never good at going home</i><i>so take the long way round with me</i>"; } else minis.push({ c: c, s: null, box: box, id: s.id, seen: false }); });
      $("grid").addEventListener("click", function (e) { var c = e.target.closest(".card"); if (c) { pick(c.dataset.id, true); $("sheet").close(); } });
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { minis.forEach(function (m) { if (m.c === e.target) m.seen = e.isIntersecting; }); }); }, { root: $("sheet") }); minis.forEach(function (m) { io.observe(m.c); }); }
    document.querySelectorAll(".card").forEach(function (c) { c.setAttribute("aria-current", String(c.dataset.id === look.style)); }); $("sheet").showModal(); var t = 500, l = 0;
    requestAnimationFrame(function run(n) { if (!$("sheet").open) { minis.forEach(function (m) { if (m.s) { m.s.clear(); m.box.textContent = ""; m.s = null; } }); return; } requestAnimationFrame(run); var dt = l ? Math.min(80, n - l) : 16; l = n; if (!still.matches) t = (t + dt) % LONG; minis.forEach(function (m) { if (!m.seen) return; if (!m.s) { m.s = lyStyles.create(m.box, { small: true, reduced: function () { return still.matches; } }); m.s.setStyle(m.id); m.s.setWords(WORDS); m.s.setColors(look.match && cover ? cover : look.ink); } m.s.update(t, dt, false); }); });
  }
  $("all").addEventListener("click", sheet); $("sheetX").addEventListener("click", function () { $("sheet").close(); }); $("sheet").addEventListener("click", function (e) { if (e.target === this) this.close(); });
  $("lookB").addEventListener("click", function () { var on = app.classList.toggle("look-on"); this.setAttribute("aria-expanded", String(on)); panel(null); });
  addEventListener("resize", fs); fs();
})();

/* styles.js: every way the words can arrive. One stage, one clock, thirteen looks.
     var st = lyStyles.create(stageEl, { reduced, iconKey, iconNode });
     st.setWords([{ start, end, text, lineIdx }, ...]);  st.update(posMs, dtMs, snap);  st.setStyle(id);
   Ship, Lens and Icons come from karaoke.js. The others live here. All of them are a function of the playback
   position, so a seek is always safe. */
(function (root) {
  "use strict";
  var LIST = [
    { id: "wall", name: "Wall", line: "The whole song on one wall, rising as it is sung" },
    { id: "full", name: "Poster", line: "Every word as wide as the screen" },
    { id: "dots", name: "Record", line: "A spinning record whose dots jump into the words. Touch it" },
    { id: "visual", name: "Icons", line: "One word at a time, with a drawing for the ones that have one" },
    { id: "messages", name: "Messages", line: "The song as a chat that types itself" },
    { id: "focus", name: "Focus", line: "Words come into focus where they stand" },
    { id: "reels", name: "Reels", line: "Three words at a time, dropped in like a slot machine" },
    { id: "stars", name: "Stars", line: "Each line drawn as a constellation" },
    { id: "ship", name: "Drift", line: "Words land on a wall that drifts in 3D" },
    { id: "fisheye", name: "Lens", line: "A tight stack, bulging through a lens" },
    { id: "fisheye-visual", name: "Lens and icons", line: "The lens, with drawings beside the words" },
    { id: "code", name: "Code", line: "The lyric typed into an editor" },
    { id: "lines", name: "Lines", line: "Plain synced lines. Works for songs without word timing" }
  ];
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(i, s) { var x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); }
  function out(p) { return 1 - Math.pow(1 - clamp(p, 0, 1), 4); }
  function back(p) { p = clamp(p, 0, 1); var c = 1.7; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); }
  function el(cls, parent, text) { var e = document.createElement("div"); e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
  function last(list, pos) { var lo = 0, hi = list.length - 1, a = -1; while (lo <= hi) { var m = (lo + hi) >> 1; if (list[m].start <= pos) { a = m; lo = m + 1; } else hi = m - 1; } return a; }
  /* phrases of at most n words, cut where the lines end */
  function phrases(words, n) {
    var res = [], cur = null, by = {};
    words.forEach(function (w) { (by[w.lineIdx] = by[w.lineIdx] || []).push(w); });
    words.forEach(function (w) {
      var len = by[w.lineIdx].length, part = Math.ceil(len / Math.max(1, Math.ceil(len / n)));
      if (!cur || cur.li !== w.lineIdx || cur.w.length >= part) { cur = { li: w.lineIdx, w: [], start: w.start, i: res.length }; res.push(cur); }
      cur.w.push(w); cur.end = w.end;
    });
    res.forEach(function (p, i) { p.out = res[i + 1] ? Math.min(res[i + 1].start, p.end + 2600) : p.end + 2600; });
    return res;
  }
  function css(c, name) { return getComputedStyle(c.stage).getPropertyValue(name).trim() || "#fff"; }

  /* ---- fitting a word to a width with the font's own width axis (same table as yoshik.xyz) ---- */
  var A = root.LYW ? LYW.at : [100], G = root.LYW ? LYW.g : {};
  function ink(t, w) {
    var i = 0; while (i < A.length - 2 && w > A[i + 1]) i++; var f = clamp((w - A[i]) / (A[i + 1] - A[i]), 0, 1), s = 0;
    var at = function (ch, k) { var r = G[ch] || G.n; return r[i][k] + (r[i + 1][k] - r[i][k]) * f; };
    for (var j = 0; j < t.length; j++) s += at(t[j], 0); return [s - at(t[0], 1) - at(t[t.length - 1], 2), at(t[0], 1)];
  }
  function fit(e, t, W, H) {
    var lo = 25, hi = 151, r = W / H; for (var k = 0; k < 13; k++) { var m = (lo + hi) / 2; if (ink(t, m)[0] > r) hi = m; else lo = m; }
    var q = ink(t, lo), sx = r / q[0]; e.style.fontSize = H.toFixed(1) + "px"; e.style.fontVariationSettings = '"wdth" ' + lo.toFixed(1); e.style.transform = "translateX(" + (-q[1] * H * sx).toFixed(1) + "px) scaleX(" + sx.toFixed(4) + ")";
  }

  var R = {};
  /* ---------- Poster: rows that fill the screen; the row being sung is tall and the others make room ---------- */
  R.full = function (c) {
    var list, cur = -1, rows = [], box;
    function build(p) {
      box = el("po", c.root); rows = []; var row = null;
      p.w.forEach(function (w) { if (!row || (row.t + " " + w.text).length > 7) { row = { w: [], t: "", h: 1 }; rows.push(row); } row.w.push(w); row.t += (row.t ? " " : "") + w.text; });
      rows.forEach(function (r) { r.e = el("po-r", box); r.s = el("po-t", r.e); r.w.forEach(function (w, i) { w._p = document.createElement("span"); w._p.textContent = (i ? " " : "") + w.text; r.s.appendChild(w._p); }); });
    }
    return {
      words: function () { list = phrases(c.words, 5); cur = -1; },
      update: function (pos, dt, snap) {
        var i = last(list, pos + 60); if (i < 0) i = 0; if (!list.length) return;
        if (i !== cur) { if (box) { if (snap || c.rm) box.remove(); else { var o = box; o.classList.add("bye"); setTimeout(function () { o.remove(); }, 260); } } cur = i; build(list[i]); }
        var W = c.W * 0.92, H = c.H * (c.small ? 0.74 : c.W < 700 ? 0.4 : 0.54) * Math.min(1.12, c.size), gap = Math.max(6, c.H * 0.016), sum = 0, any = false;
        rows.forEach(function (r) { var on = pos >= r.w[0].start - 40 && pos < (r.next = r.w[r.w.length - 1].end); var g = on ? 1.75 : 1; r.h = snap || c.rm ? g : r.h + (g - r.h) * (1 - Math.exp(-dt / 85)); sum += r.h; });
        var free = Math.min(H, rows.length * W * 0.34) - gap * (rows.length - 1);
        rows.forEach(function (r) { var h = r.h / sum * free; r.e.style.height = h.toFixed(1) + "px"; r.e.style.width = W + "px"; r.e.style.marginBottom = gap + "px"; fit(r.s, r.t, W, h); r.w.forEach(function (w) { var k = pos < w.start ? "" : pos < Math.max(w.end, w.start + 120) ? "on" : "was"; if (w._p.className !== k) w._p.className = k; }); });
      }
    };
  };
  /* ---------- Wall ---------- */
  R.wall = function (c) {
    var col, L, y = null, act = -1;
    function place() { L.forEach(function (l) { l.y = l.e.offsetTop + l.e.offsetHeight / 2; }); }
    return {
      words: function () {
        c.root.textContent = ""; col = el("wa", c.root); y = null; act = -1; L = phrases(c.words, 99);
        L.forEach(function (l) { l.e = el("wa-l", col); l.w.forEach(function (w, i) { w._s = document.createElement("span"); w._s.textContent = w.text; l.e.appendChild(w._s); if (i < l.w.length - 1) l.e.appendChild(document.createTextNode(" ")); }); l.on = null; }); place();
      },
      resize: function () { if (L) place(); },
      update: function (pos, dt, snap) {
        if (!L.length) return; var i = Math.max(0, last(L, pos + 120)), l = L[i], n = L[i + 1], f = n ? clamp((pos - (n.start - 420)) / 420, 0, 1) : 0; f = f * f * (3 - 2 * f);
        var t = l.y + (n ? (n.y - l.y) * f : 0); y = snap || y == null || c.rm ? t : y + (t - y) * (1 - Math.exp(-dt / 130));
        col.style.transform = "translateY(" + (c.H * 0.46 - y).toFixed(1) + "px)";
        if (i !== act) { L.forEach(function (q, k) { var s = Math.abs(k - i); q.e.style.opacity = s > 6 ? 0 : 1; }); }
        for (var k = Math.max(0, Math.min(i, act) - 1); k <= Math.min(L.length - 1, Math.max(i, act) + 1); k++) L[k].w.forEach(function (w) { var s = pos < w.start ? "" : k < i ? "was" : pos < w.end + 60 ? "on" : "sung"; if (w._s.className !== s) w._s.className = s; });
        if (snap) L.forEach(function (q, k) { q.w.forEach(function (w) { w._s.className = k < i ? "was" : pos < w.start ? "" : "sung"; }); }); act = i;
      }
    };
  };
  /* ---------- Focus ---------- */
  R.focus = function (c) {
    var list, cur = -1, box, old;
    return {
      words: function () { list = phrases(c.words, 7); cur = -1; box = old = null; },
      update: function (pos, dt, snap) {
        if (!list.length) return; var i = Math.max(0, last(list, pos + 80));
        if (i !== cur) { if (old) old.remove(); old = box; if (old) { if (snap) { old.remove(); old = null; } else old.classList.add("bye"); } cur = i; box = el("fo", c.root); list[i].w.forEach(function (w) { w._f = document.createElement("span"); w._f.textContent = w.text; box.appendChild(w._f); box.appendChild(document.createTextNode(" ")); }); }
        list[i].w.forEach(function (w) { var p = c.rm ? (pos >= w.start ? 1 : 0) : out((pos - w.start + 60) / clamp((w.end - w.start) * 0.9, 180, 520)); w._f.style.opacity = (0.05 + 0.95 * p).toFixed(3); w._f.style.filter = p > 0.985 ? "none" : "blur(" + ((1 - p) * 0.16).toFixed(3) + "em)"; w._f.style.color = pos >= w.start && pos < w.end ? "var(--lyric)" : "color-mix(in srgb, var(--lyric) 82%, var(--secondary))"; });
      }
    };
  };
  /* ---------- Reels ---------- */
  R.reels = function (c) {
    var list, cur = -1, box, rows = [];
    return {
      words: function () { list = phrases(c.words, 3); cur = -1; box = null; },
      update: function (pos, dt, snap) {
        if (!list.length) return; var i = Math.max(0, last(list, pos + 50)), p = list[i];
        if (i !== cur) { if (box) { var o = box; if (snap || c.rm) o.remove(); else { o.classList.add("bye"); setTimeout(function () { o.remove(); }, 300); } } cur = i; box = el("re", c.root); rows = p.w.map(function (w, k) { var r = el("re-r", box), t = el("re-t", r, w.text); return { w: w, t: t, f: 1, k: k }; }); rows.forEach(function (r) { r.f = Math.min(1, c.W * 0.9 / (r.t.offsetWidth || 1)); }); }
        rows.forEach(function (r) { var q = c.rm ? (pos >= r.w.start ? 1 : 0) : clamp((pos - r.w.start + 70) / 300, 0, 1), y = (back(q) - 1) * (r.k % 2 ? -1 : 1) * 118; r.t.style.transform = "translate(-50%," + y.toFixed(1) + "%) scale(" + r.f.toFixed(3) + ")"; r.t.style.filter = q > 0 && q < 0.8 ? "blur(" + ((0.8 - q) * 5).toFixed(1) + "px)" : "none"; r.t.className = "re-t" + (pos >= r.w.start && pos < r.w.end + 80 ? " on" : ""); });
      }
    };
  };
  /* ---------- Messages ---------- */
  R.messages = function (c) {
    var L, col, shown = -1, dots;
    function side(l) { return Math.floor(l.i / 2) % 2 ? "me" : "you"; }
    function add(l, now) { l.e = el("ms-b " + side(l) + (now ? " pop" : ""), col); l.n = 0; l.w.forEach(function (w) { w._m = document.createElement("span"); w._m.textContent = w.text + " "; w._m.hidden = true; l.e.appendChild(w._m); }); }
    return {
      words: function () { c.root.textContent = ""; col = el("ms", c.root); L = phrases(c.words, 12); shown = -1; dots = null; },
      update: function (pos, dt, snap) {
        if (!L.length) return; var i = last(L, pos);
        if (i !== shown) {
          if (i < shown || i - shown > 3 || snap) { col.textContent = ""; dots = null; for (var k = Math.max(0, i - 7); k <= i; k++) add(L[k], false); }
          else for (k = shown + 1; k <= i; k++) { if (dots) { dots.remove(); dots = null; } add(L[k], true); }
          shown = i; while (col.children.length > 9) col.firstChild.remove();
          [].forEach.call(col.children, function (b, k) { b.classList.toggle("tail", !b.nextSibling || b.nextSibling.classList.contains("me") !== b.classList.contains("me")); });
        }
        for (k = Math.max(0, i - 7); k <= i; k++) if (L[k].e) L[k].w.forEach(function (w, j) { var h = j > 0 && pos < w.start; if (w._m.hidden !== h) w._m.hidden = h; });
        var n = L[i + 1], want = n && n.start - pos < 1500 && n.start - pos > 120 && (i < 0 || pos > L[i].end + 250);
        if (want && !dots) { dots = el("ms-b tail dots " + side(n) + " pop", col); dots.innerHTML = "<i></i><i></i><i></i>"; } else if (!want && dots) { dots.remove(); dots = null; }
      }
    };
  };
  /* ---------- Code ---------- */
  R.code = function (c) {
    var L, col, act = -2, FR = [["say(", "\"", "\"", ");"], ["await ", "\"", "\"", ".sung();"], ["", "// ", "", ""], ["const line = ", "\"", "\"", ";"], ["repeat(() => ", "\"", "\"", ");"]];
    return {
      words: function () { c.root.textContent = ""; col = el("co", c.root); L = phrases(c.words, 9); act = -2; L.forEach(function (l) { l.f = FR[Math.floor(rnd(l.i, 5) * FR.length)]; }); },
      update: function (pos, dt, snap) {
        var i = last(L, pos + 40);
        if (i !== act) {
          act = i; col.textContent = ""; var n = c.W < 700 ? 9 : 10;
          for (var k = Math.max(0, i - n + 3); k <= Math.min(L.length - 1, Math.max(i, 0)); k++) { var l = L[k], r = el("co-l" + (k === i ? " now" : ""), col), f = l.f; el("co-n", r, k + 1); l.t = el("co-t", r); var b = document.createElement("b"); b.textContent = f[0]; l.t.appendChild(b); l.s = document.createElement("span"); l.s.className = f[1] === "// " ? "rem" : "str"; l.t.appendChild(l.s); l.z = document.createElement("b"); l.t.appendChild(l.z); if (k !== i) { l.s.textContent = f[1] + l.w.map(function (w) { return w.text; }).join(" ") + f[2]; l.z.textContent = f[3]; } }
          if (i >= 0) { c.cur = document.createElement("i"); c.cur.className = "co-c"; L[i].t.insertBefore(c.cur, L[i].z); }
        }
        if (i < 0) return; l = L[i]; var s = l.f[1], done = pos > l.end;
        l.w.forEach(function (w, j) { if (pos < w.start) return; var p = clamp((pos - w.start) / clamp((w.end - w.start) * 0.7, 60, 420), 0, 1); s += (j ? " " : "") + w.text.slice(0, Math.ceil(w.text.length * p)); });
        s += done ? l.f[2] : ""; if (l.s.textContent !== s) l.s.textContent = s; if (l.z.textContent !== (done ? l.f[3] : "")) l.z.textContent = done ? l.f[3] : "";
      }
    };
  };
  /* a canvas that fills the stage, sharp but never larger than it helps */
  function sheet(c) {
    var v = document.createElement("canvas"); v.className = "cv"; c.root.appendChild(v); var g = v.getContext("2d");
    return { g: g, v: v, size: function () { var d = Math.min(devicePixelRatio || 1, c.W > 900 ? 1.5 : 2); v.width = c.W * d; v.height = c.H * d; g.setTransform(d, 0, 0, d, 0, 0); } };
  }
  /* ---------- Stars ---------- */
  R.stars = function (c) {
    var list, cur = -1, S, lab, field = [], old = null, T = 0; for (var i = 0; i < 150; i++) field.push([rnd(i, 1), rnd(i, 2), rnd(i, 3)]);
    function pts(p) { var n = p.w.length; return p.w.map(function (w, k) { var x = n === 1 ? 0.5 : 0.13 + 0.74 * (k / (n - 1)); return [c.W * (x + (rnd(p.i * 9 + k, 6) - 0.5) * 0.05), c.H * (0.44 + (k % 2 ? 1 : -1) * (0.05 + 0.13 * rnd(p.i * 9 + k, 7)))]; }); }
    return {
      words: function () { c.root.textContent = ""; S = sheet(c); S.size(); lab = el("st", c.root); list = phrases(c.words, c.W < 700 ? 4 : 6); cur = -1; old = null; },
      resize: function () { if (S) { S.size(); cur = -1; } },
      update: function (pos, dt, snap) {
        if (!list.length) return; T += dt; var i = Math.max(0, last(list, pos + 40)), p = list[i], g = S.g;
        if (i !== cur) { old = cur >= 0 && !snap ? { p: list[cur].P, t: 0 } : null; cur = i; lab.textContent = ""; p.P = pts(p); p.w.forEach(function (w, k) { w._l = el("st-w", lab, w.text); var up = k % 2 === 0; w._l.style.left = p.P[k][0] + "px"; w._l.style.top = p.P[k][1] + (up ? -1 : 1) * c.fs * 0.62 + "px"; }); }
        var hl = c.col.highlight, ly = c.col.lyric; g.clearRect(0, 0, c.W, c.H); g.fillStyle = ly;
        field.forEach(function (f, k) { g.globalAlpha = (0.12 + 0.3 * f[2]) * (c.rm ? 1 : 0.7 + 0.3 * Math.sin(T / 900 + k)); var x = ((f[0] + T * 0.0000035 * (0.4 + f[2])) % 1) * c.W, s = 0.8 + f[2] * 1.3; g.fillRect(x, f[1] * c.H, s, s); });
        g.lineWidth = Math.max(1.5, c.fs * 0.03); g.lineCap = "round";
        if (old) { old.t += dt; var a = 1 - old.t / 420; if (a <= 0) old = null; else { g.globalAlpha = a * 0.5; g.strokeStyle = hl; g.beginPath(); old.p.forEach(function (q, k) { g[k ? "lineTo" : "moveTo"](q[0], q[1]); }); g.stroke(); } }
        g.strokeStyle = hl; p.w.forEach(function (w, k) {
          var q = p.P[k], on = pos >= w.start, n = p.w[k + 1]; w._l.className = "st-w" + (on ? " on" : "");
          if (n && on) { var f = clamp((pos - w.start) / Math.max(80, n.start - w.start), 0, 1), z = p.P[k + 1]; g.globalAlpha = 0.85; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[0] + (z[0] - q[0]) * f, q[1] + (z[1] - q[1]) * f); g.stroke(); }
          var b = on ? back((pos - w.start) / 240) : 0, r = c.fs * (0.035 + 0.075 * b); if (on) { var gr = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], r * 6); gr.addColorStop(0, hl); gr.addColorStop(1, "transparent"); g.globalAlpha = 0.35; g.fillStyle = gr; g.fillRect(q[0] - r * 6, q[1] - r * 6, r * 12, r * 12); }
          g.globalAlpha = on ? 1 : 0.3; g.fillStyle = ly; g.beginPath(); for (var j = 0; j < 8; j++) { var R1 = j % 2 ? r * 0.42 : r * 1.5, an = j * Math.PI / 4; g[j ? "lineTo" : "moveTo"](q[0] + Math.cos(an) * R1, q[1] + Math.sin(an) * R1); } g.fill();
        }); g.globalAlpha = 1;
      }
    };
  };
  /* ---------- Record: dots in the grooves of a record; sung words pull theirs out ---------- */
  R.dots = function (c) {
    var N, D, list, cur = -1, S, rot = 0, tmp = document.createElement("canvas"), tg = tmp.getContext("2d", { willReadFrequently: true });
    function spots(p) { // where the letters of every word have ink
      var W = Math.round(c.W), H = Math.round(c.H), fs = c.fs * 1.15, lines, wid; tmp.width = W; tmp.height = H; tg.textBaseline = "middle";
      for (;; fs *= 0.9) { tg.font = "800 " + fs + "px " + c.font; lines = [[]]; wid = [0]; var sp = tg.measureText(" ").width; p.w.forEach(function (w) { var m = tg.measureText(w.text).width; if (lines[lines.length - 1].length && wid[wid.length - 1] + m > W * 0.86) { lines.push([]); wid.push(0); } lines[lines.length - 1].push([w, wid[wid.length - 1], m]); wid[wid.length - 1] += m + sp; }); if ((Math.max.apply(0, wid) < W * 0.93 && lines.length * fs < H * 0.62) || fs < 18) break; }
      var step = Math.max(3, Math.round(fs / 21)), k = 0;
      lines.forEach(function (l, li) { l.forEach(function (o) { tg.clearRect(0, 0, W, H); tg.fillStyle = "#fff"; var x = W / 2 - (wid[li] - sp) / 2 + o[1], y = H * 0.46 + (li - (lines.length - 1) / 2) * fs * 1.02; tg.fillText(o[0].text, x, y); var bx = Math.max(0, Math.floor(x - 4)), by = Math.max(0, Math.floor(y - fs * 0.75)), bw = Math.min(W - bx, Math.ceil(o[2] + 8)), bh = Math.min(H - by, Math.ceil(fs * 1.5)), d = tg.getImageData(bx, by, Math.max(1, bw), Math.max(1, bh)).data; o[0]._d = []; for (var yy = 0; yy < bh; yy += step) for (var xx = 0; xx < bw; xx += step) if (d[(yy * bw + xx) * 4 + 3] > 120) o[0]._d.push([bx + xx, by + yy]); }); });
      p.dot = step * 0.78; var order = []; for (k = 0; k < N; k++) order.push(k); order.sort(function (a, b) { return rnd(a, p.i + 11) - rnd(b, p.i + 11); }); k = 0;
      D.forEach(function (d) { d.w = null; }); p.w.forEach(function (w) { w._d.forEach(function (s) { if (k < N) { var d = D[order[k++]]; d.w = w; d.tx = s[0]; d.ty = s[1]; } }); });
    }
    return {
      words: function () { c.root.textContent = ""; S = sheet(c); S.size(); list = phrases(c.words, c.W < 700 ? 4 : 6); cur = -1; N = c.small ? 700 : c.W < 700 ? 2200 : 3600; D = []; for (var k = 0; k < N; k++) { var ring = 0.2 + 0.8 * Math.sqrt(rnd(k, 1)); ring = Math.round(ring * 26) / 26; D.push({ a: rnd(k, 2) * 6.283, r: ring, x: c.W / 2, y: c.H / 2, vx: 0, vy: 0, w: null, s: rnd(k, 3) }); } },
      resize: function () { if (S) { S.size(); cur = -1; } },
      update: function (pos, dt, snap) {
        if (!list.length) return; var i = Math.max(0, last(list, pos + 90)); if (i !== cur) { cur = i; spots(list[i]); } var p = list[i], g = S.g; rot += dt * 0.00042 * (c.rm ? 0 : 1);
        var cx = c.W / 2, cy = c.H * 0.46, rr = Math.min(c.W, c.H) * 0.43, f = Math.min(2.2, dt / 16.7), live = pos < p.out, px = c.px, py = c.py, near = rr * 0.3, dot = p.dot, a = 1, b = 2;
        g.clearRect(0, 0, c.W, c.H); var rec = c.col.secondary, ly = c.col.lyric, hl = c.col.highlight;
        for (var pass = 0; pass < 3; pass++) {
          g.fillStyle = pass === 0 ? rec : pass === 1 ? ly : hl;
          for (var k = 0; k < N; k++) {
            var d = D[k], inW = d.w && live && pos > d.w.start - 90, kind = !inW ? 0 : pos < d.w.end ? 2 : 1; if (pass === 0) {
              var an = d.a + rot, X = inW ? d.tx : cx + Math.cos(an) * d.r * rr, Y = inW ? d.ty : cy + Math.sin(an) * d.r * rr, st = inW ? 0.17 : 0.05;
              if (snap || c.rm) { d.x = X; d.y = Y; d.vx = d.vy = 0; } else { d.vx += (X - d.x) * st * f; d.vy += (Y - d.y) * st * f; if (px != null) { var ex = d.x - px, ey = d.y - py, e2 = ex * ex + ey * ey; if (e2 < near * near) { var e = Math.sqrt(e2) || 1, q = (1 - e / near) * 5 * f; d.vx += ex / e * q; d.vy += ey / e * q; } } var dm = Math.pow(inW ? 0.62 : 0.8, f); d.vx *= dm; d.vy *= dm; d.x += d.vx * f; d.y += d.vy * f; }
            }
            if (kind !== pass) continue; var z = kind ? dot : 1 + d.s * 1.3; g.globalAlpha = kind ? 1 : 0.28 + 0.4 * d.s; g.fillRect(d.x - z / 2, d.y - z / 2, z, z);
          }
        }
        g.globalAlpha = 1;
      }
    };
  };

  /* ---------- the stage ---------- */
  function create(stage, opts) {
    opts = opts || {}; stage.classList.add("ly-stage");
    var vkBox = document.createElement("div"); vkBox.className = "vk"; vkBox.innerHTML = '<div class="vk-world"></div>'; stage.appendChild(vkBox);
    var base = document.createElement("div"); base.className = "ly-root"; stage.appendChild(base);
    var vk = root.ykVK.create(vkBox, opts), OLD = { ship: 1, fisheye: 1, "fisheye-visual": 1, visual: 1 };
    var c = { stage: stage, root: base, words: [], W: 1, H: 1, fs: 60, size: 1, rm: false, col: { lyric: "#ffffff", highlight: "#ff3d8b", secondary: "#d6906c" }, font: '"Bricolage Grotesque"', px: null, py: null, small: !!opts.small }, id = "full", now = null, dirty = true;
    function size() { c.W = stage.clientWidth || 1; c.H = stage.clientHeight || 1; c.fs = clamp(Math.min(c.W * 0.105, c.H * 0.16), c.small ? 10 : 34, 170) * c.size; stage.style.setProperty("--fs", c.fs.toFixed(1) + "px"); }
    function mount() { base.textContent = ""; base.className = "ly-root is-" + id; now = OLD[id] || id === "lines" ? null : R[id](c); vkBox.style.display = OLD[id] ? "" : "none"; if (OLD[id]) { vk.setStyle(id); vk.resize(); vk.setWords(c.words); } else if (now) now.words(); dirty = true; }
    stage.addEventListener("pointermove", function (e) { var r = stage.getBoundingClientRect(); c.px = e.clientX - r.left; c.py = e.clientY - r.top; }, { passive: true });
    ["pointerleave", "pointerup", "pointercancel"].forEach(function (n) { stage.addEventListener(n, function (e) { if (n === "pointerleave" || e.pointerType !== "mouse") c.px = c.py = null; }); });
    var api = {
      setWords: function (w) { c.words = (w || []).map(function (x, i) { return { i: i, text: x.text, start: x.start, end: Math.max(x.end, x.start + 60), lineIdx: x.lineIdx || 0 }; }); c.words.forEach(function (x, i) { var n = c.words[i + 1]; if (n) x.end = Math.max(x.start + 60, Math.min(x.end, n.start)); }); size(); mount(); },
      clear: function () { api.setWords([]); },
      setStyle: function (n) { if (n === id && now) return; id = n; stage.dataset.look = n; mount(); },
      setColors: function (k) { Object.assign(c.col, k); for (var n in k) stage.style.setProperty("--" + n, k[n]); vk.setColors(k); },
      setSize: function (s) { c.size = s; api.resize(); }, setFont: function (f, extra) { c.font = f; stage.style.setProperty("--face", f); stage.style.setProperty("--faceset", extra || "normal"); api.resize(); },
      resize: function () { size(); vkBox.style.setProperty("zoom", c.size); if (OLD[id]) vk.resize(); else if (now) { if (now.resize) now.resize(); dirty = true; } },
      update: function (pos, dt, snap) { if (!c.words.length) return; c.rm = opts.reduced ? !!opts.reduced() : false; dt = clamp(dt || 16, 1, 100); snap = snap || dirty; dirty = false; if (OLD[id]) vk.update(pos, dt, snap); else if (now) now.update(pos, dt, snap); },
      get style() { return id; }, get count() { return c.words.length; }
    };
    if (root.ResizeObserver) new ResizeObserver(function () { api.resize(); }).observe(stage);
    if (document.fonts) document.fonts.ready.then(function () { api.resize(); });
    size(); return api;
  }
  root.lyStyles = { create: create, LIST: LIST };
})(window);

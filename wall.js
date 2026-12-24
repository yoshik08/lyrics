/* wall.js: the whole song on one wall. Word by word where the words are timed, line by line where only the lines are.
     var w = ykWall.create(host, { onSeek: function (ms) {}, reduced: function () {}, small: false });
     w.set([{ time, end, words: [{ text, start, end }] }  or  { time, end, text }]);   times in ms
     w.update(positionMs, dtMs, snap);   once per frame
   Used by yoshik.xyz, yoshik.xyz/lyrics and yoshik.xyz/play (this file and wall.css, copied as they are).
   What is lit is only ever a function of the position, so a seek can not leave anything behind. The scroll is one
   critically damped spring: it never overshoots, and a new target never makes it jerk. */
(function (root) {
  "use strict";
  var FREE_MS = 2800, GAP_MS = 6500;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function create(host, opts) {
    opts = opts || {};
    host.classList.add("yw"); if (opts.onSeek) host.classList.add("yw-tap");
    var col = document.createElement("div"); col.className = "yw-col"; host.appendChild(col);
    var L = [], cur = -1, y = 0, v = 0, H = 1, placed = false, free = 0, fv = 0, drag = null, dead = false, shownLo = 0, shownHi = -1;

    /* silence gets three dots that fill, so a long intro does not look broken */
    function withRests(lines) {
      var out = [];
      lines.forEach(function (l, i) {
        var words = l.words && l.words.length ? l.words : null, before = i ? out[out.length - 1] : null;
        var from = i ? before.end : 0;
        if (l.time - from > GAP_MS) out.push({ time: from + (i ? 500 : 300), end: l.time - 350, rest: true });
        var next = lines[i + 1], end = l.end || (words ? words[words.length - 1].end : 0);
        if (!end || end <= l.time) end = next ? Math.min(next.time, l.time + 5000) : l.time + 5000;
        if (next && !words) end = Math.min(end, next.time);
        out.push({ time: words ? Math.min(l.time, words[0].start) : l.time, end: end, words: words, text: l.text, gap: !!l.gap });
      });
      return out;
    }
    function set(lines) {
      col.textContent = ""; cur = -1; placed = false; free = 0; fv = 0; shownLo = 0; shownHi = -1;
      L = withRests(lines || []);
      L.forEach(function (l, i) {
        var e = document.createElement("div"); e.className = "yw-l" + (l.rest ? " yw-rest" : l.words ? "" : " yw-whole") + (l.gap ? " yw-gap" : ""); e.dataset.i = i;
        if (l.rest) e.innerHTML = "<i></i><i></i><i></i>";
        else if (l.words) l.words.forEach(function (w, j) { w.e = document.createElement("span"); w.e.textContent = w.text; w.k = ""; e.appendChild(w.e); if (j < l.words.length - 1) e.appendChild(document.createTextNode(" ")); });
        else e.textContent = l.text;
        l.e = e; l.k = ""; col.appendChild(e);
      });
      place();
    }
    function place() {
      H = host.clientHeight || 1; if (!L.length || !host.clientWidth) return;
      L.forEach(function (l) { l.y = l.e.offsetTop + l.e.offsetHeight / 2; l.h = l.e.offsetHeight; }); placed = true;
    }
    function find(pos) { // last line that has begun
      var i = cur; if (i >= 0 && i < L.length && pos >= L[i].time) { while (i + 1 < L.length && L[i + 1].time <= pos) i++; return i; }
      var lo = 0, hi = L.length - 1, a = -1; while (lo <= hi) { var m = (lo + hi) >> 1; if (L[m].time <= pos) { a = m; lo = m + 1; } else hi = m - 1; } return a;
    }
    function state(l, k) { if (l.k !== k) { l.k = k; l.e.classList.toggle("yw-now", k === "now"); l.e.classList.toggle("yw-past", k === "past"); } }
    function light(l, pos, all) {
      if (!l.words) return;
      for (var j = 0; j < l.words.length; j++) { var w = l.words[j], k = all === "past" ? "was" : all === "next" || pos < w.start ? "" : pos < w.end ? "on" : "sung"; if (w.k !== k) { w.k = k; w.e.className = k; } }
    }
    /* only what can be seen is painted */
    function cull() {
      var a = y - H * 1.1, b = y + H * 1.1, lo = 0, hi = L.length - 1; while (lo < L.length && L[lo].y + L[lo].h < a) lo++; while (hi > lo && L[hi].y - L[hi].h > b) hi--;
      if (lo === shownLo && hi === shownHi) return;
      L.forEach(function (l, i) { var on = i >= lo && i <= hi; if (l.v !== on) { l.v = on; l.e.style.visibility = on ? "" : "hidden"; } }); shownLo = lo; shownHi = hi;
    }

    function update(pos, dt, snap) {
      if (dead || !L.length) return; if (!placed) { place(); if (!placed) return; snap = true; }
      dt = clamp(dt || 16, 1, 64) / 1000;
      var i = find(pos), changed = i !== cur, was = cur; cur = i;
      if (changed || snap) {
        for (var k = 0; k < L.length; k++) {
          if (!snap && k < Math.min(i, was) - 1) continue; if (!snap && k > Math.max(i, was) + 1) break;
          state(L[k], k === i ? "now" : k < i ? "past" : ""); if (k !== i) light(L[k], pos, k < i ? "past" : "next");
        }
      }
      if (i >= 0) { var l = L[i]; light(l, pos); if (l.rest) l.e.style.setProperty("--p", clamp((pos - l.time) / Math.max(1, l.end - l.time), 0, 1).toFixed(3)); if (i > 0 && L[i - 1].words && pos < L[i - 1].end) light(L[i - 1], pos); }

      /* the wall sets off just before the next line is sung, so the line is in place when its first word is */
      var at = Math.max(0, i), n = L[at + 1], goal = L[at].y;
      if (n && i >= 0 && pos > n.time - 260 && pos > L[at].end - 200) goal = n.y;
      var now = performance.now();
      if (drag) { /* the finger has it */ }
      else if (free > now) { if (Math.abs(fv) > 4) { y += fv * dt; fv *= Math.exp(-dt * 3.2); } y = clamp(y, L[0].y, L[L.length - 1].y); v = 0; }
      else if (snap || (opts.reduced && opts.reduced())) { y = goal; v = 0; }
      else { var om = 8.2, x = y - goal, t = (v + om * x) * dt, e = Math.exp(-om * dt); v = (v - om * t) * e; y = goal + (x + t) * e; if (Math.abs(y - goal) < 0.05 && Math.abs(v) < 0.5) { y = goal; v = 0; } }
      host.classList.toggle("yw-free", !!drag || free > now);
      cull();
      col.style.transform = "translate3d(0," + (H * (opts.anchor || parseFloat(getAnchor()) || 0.46) - y).toFixed(2) + "px,0)";
    }
    var anchor = null; function getAnchor() { if (anchor == null) anchor = getComputedStyle(host).getPropertyValue("--yw-at") || "0.46"; return anchor; }

    if (!opts.small) {
      host.addEventListener("wheel", function (e) { if (!L.length || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault(); y = clamp(y + e.deltaY * (e.deltaMode ? 30 : 0.9), L[0].y, L[L.length - 1].y); fv = 0; free = performance.now() + FREE_MS; }, { passive: false });
      host.addEventListener("pointerdown", function (e) { if (e.button || !L.length) return; drag = null; host._p = { id: e.pointerId, x: e.clientX, y: e.clientY, y0: y, t: e.timeStamp, ly: e.clientY, v: 0, line: e.target.closest ? e.target.closest(".yw-l") : null }; });
      host.addEventListener("pointermove", function (e) {
        var p = host._p; if (!p || p.id !== e.pointerId) return; var dy = e.clientY - p.y, dx = e.clientX - p.x;
        if (!drag) { if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) { host._p = null; return; } if (Math.abs(dy) < 8) return; drag = p; p.y += dy > 0 ? 8 : -8; try { host.setPointerCapture(e.pointerId); } catch (x) {} }
        var dt = Math.max(1, e.timeStamp - p.t); p.v = p.v * 0.6 - (e.clientY - p.ly) / dt * 400; p.t = e.timeStamp; p.ly = e.clientY; y = clamp(p.y0 - (e.clientY - p.y), L[0].y - 60, L[L.length - 1].y + 60);
      });
      var up = function (e) {
        var p = host._p; if (!p || p.id !== e.pointerId) return; host._p = null;
        if (drag) { fv = e.timeStamp - p.t > 90 ? 0 : clamp(p.v, -4000, 4000); drag = null; free = performance.now() + FREE_MS; return; }
        if (e.type === "pointerup" && p.line && opts.onSeek) { var l = L[+p.line.dataset.i]; if (l && !l.rest) { free = 0; opts.onSeek(l.words ? l.words[0].start : l.time); } }
      };
      host.addEventListener("pointerup", up); host.addEventListener("pointercancel", up);
    }
    var ro = root.ResizeObserver ? new ResizeObserver(function () { anchor = null; placed = false; }) : null; if (ro) ro.observe(host);
    if (document.fonts) document.fonts.ready.then(function () { placed = false; });
    return { set: set, update: update, clear: function () { set([]); }, resize: function () { anchor = null; placed = false; }, destroy: function () { dead = true; if (ro) ro.disconnect(); col.remove(); }, get count() { return L.length; } };
  }
  root.ykWall = { create: create };
})(window);

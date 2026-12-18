"use strict";
/* Mock-up picture: colored by your own stripe plan, and it follows the exact row you are on. */
SHAPES.hood.name = "Hooded scarf (shaped by stitches)"; SHAPES.scarf.name = "Scarf (shaped by stitches)";
function clampN(v, lo, hi, d) { v = parseInt(v, 10); return isNaN(v) ? d : Math.max(lo, Math.min(hi, v)); }
function planOf(p) {
  var x = X(p);
  if (x.plan && x.plan.length) return x.plan;
  var c = stripesOf(p);
  if (x.stripes && c.length > 1) return [{ c: c[0], n: 12 }, { c: c[1], n: 12 }];
  if (shapeOf(p) === "slipper") return [{ c: SLIP[0], n: 8 }, { c: SLIP[1], n: 8 }];
  return [{ c: c[0], n: 1 }];
}
function edgeOf(p) { var x = X(p); return x.edge || (x.stripes && x.stripes[2]) || SLIP[2]; }
/* where the hood part of a hooded scarf sits along its length (0 to 1) */
function hoodRange(p) {
  var s = p.data.sections, total = p.rows.length, a = -1, b = -1, e = -1;
  s.forEach(function (sc, k) { if (a < 0 && /hood/i.test(sc.name)) a = k; });
  if (a < 0) return [0.38, 0.62];
  s.forEach(function (sc, k) { if (k >= a && /rejoin/i.test(sc.name)) b = k; if (/hood/i.test(sc.name)) e = k; });
  var end = b >= 0 ? p.starts[b] : p.starts[e] + s[e].rows.length;
  return [p.starts[a] / total, Math.max(end, p.starts[a] + 1) / total];
}
/* outline drawn from the pattern's own stitch counts: thin at the tips, wide where the stitches are */
function profileD(p, sh) {
  var total = p.rows.length, vals = [], last = null, known = 0, i, max = 1;
  for (i = 0; i < total; i++) { var s = p.rows[i].s; if (s !== null && s > 0) { last = s; known++; } vals.push(last); }
  if (known < total * 0.4) return null;
  var first = vals.filter(function (v) { return v !== null; })[0];
  vals = vals.map(function (v) { return v === null ? first : v; });
  vals.forEach(function (v) { if (v > max) max = v; });
  var N = Math.min(total, 160), top = [], bot = [], j, X0 = 16, W = sh.w - 32, cy = 75;
  for (j = 0; j < N; j++) {
    var hh = Math.max(9, vals[Math.round(j * (total - 1) / Math.max(1, N - 1))] / max * 112), x = (X0 + j / Math.max(1, N - 1) * W).toFixed(1);
    top.push(x + " " + (cy - hh / 2).toFixed(1)); bot.unshift(x + " " + (cy + hh / 2).toFixed(1));
  }
  return "M" + top.join("L") + "L" + bot.join("L") + "Z";
}
progressSvg = function (p) {
  if (!p.rows) expand(p);
  var key = shapeOf(p), sh = SHAPES[key], total = p.rows.length, idx = Math.min(p.progress.idx, total), x = X(p);
  var X0 = 16, W = sh.w - 32, d = sh.d, id = "c" + Math.random().toString(36).slice(2, 6), out = "", pl = planOf(p), i, r;
  var pd = (key === "hood" || key === "scarf") ? profileD(p, sh) : null;
  if (pd) d = pd;
  else if (key === "hood") {
    var hr = hoodRange(p), xa = (X0 + hr[0] * W).toFixed(1), xb = (X0 + hr[1] * W).toFixed(1), m = ((+xa + +xb) / 2).toFixed(1), k = ((xb - xa) * 0.22).toFixed(1);
    d = "M16 92Q16 82 28 82L" + xa + " 82C" + xa + " 40 " + (+xa + +k) + " 14 " + m + " 14C" + (xb - k) + " 14 " + xb + " 40 " + xb + " 82L332 82Q344 82 344 92L344 114Q344 124 332 124L28 124Q16 124 16 114Z";
  }
  if (pl.length === 1) out = '<rect x="' + X0 + '" y="0" width="' + W + '" height="' + sh.h + '" fill="' + pl[0].c + '"/>';
  else for (r = 0, i = 0; r < total; i++) {
    var st = pl[i % pl.length], e = Math.min(total, r + Math.max(1, st.n));
    out += '<rect x="' + (X0 + r / total * W).toFixed(2) + '" y="0" width="' + ((e - r) / total * W + 0.4).toFixed(2) + '" height="' + sh.h + '" fill="' + st.c + '"/>'; r = e;
  }
  var px = X0 + idx / total * W;
  if (!x.full && idx < total) out += '<rect x="' + px.toFixed(2) + '" y="0" width="' + (X0 + W - px + 1).toFixed(2) + '" height="' + sh.h + '" fill="#fffafc" opacity=".66"/>';
  if (p.data.sections.length >= 2 && p.data.sections.length <= 16) p.starts.forEach(function (s, j) { if (j) out += '<line x1="' + (X0 + s / total * W).toFixed(1) + '" x2="' + (X0 + s / total * W).toFixed(1) + '" y1="0" y2="' + sh.h + '" stroke="#3f1521" stroke-opacity=".22" stroke-width="1"/>'; });
  if (idx < total) out += '<line x1="' + px.toFixed(2) + '" x2="' + px.toFixed(2) + '" y1="0" y2="' + sh.h + '" stroke="#3e4827" stroke-width="4"/>';
  return '<svg class="prog" viewBox="0 0 ' + sh.w + ' ' + sh.h + '" role="img" aria-label="Mock-up: ' + Math.round(idx / total * 100) + ' percent knitted"><defs><clipPath id="' + id + '"><path d="' + d + '"/></clipPath></defs><g clip-path="url(#' + id + ')">' + out + '</g><path d="' + d + '" fill="none" stroke="#3f1521" stroke-width="5" stroke-linejoin="round"/>' + (sh.rim && idx >= total ? '<path d="' + sh.rim + '" fill="none" stroke="' + edgeOf(p) + '" stroke-width="9" stroke-linecap="round"/>' : '') + '</svg>';
};

/* the old color boxes are replaced by the Colors section below */
var basePlan4 = paintPlan;
paintPlan = function () {
  basePlan4();
  Array.prototype.slice.call(planBox.children).forEach(function (e) { if (e.classList.contains("swatches") || (e.tagName === "P" && e.textContent === "Colors:")) e.remove(); });
};

var colorBox = h("div"), prevEl = h("div", { "class": "progpic" });
(function () { var d = h("details", {}, [h("summary", { text: "Colors and mock-up" }), colorBox]), at = planBox.parentNode; at.parentNode.insertBefore(d, at.nextSibling); })();
function savePlan(pl) { X(cur).plan = pl.map(function (s) { return { c: s.c, n: s.n }; }); saveSoon(); renderExtrasLive(); }
function paintColors() {
  var p = cur; if (!p) return;
  var x = X(p), pl = planOf(p).map(function (s) { return { c: s.c, n: s.n }; });
  colorBox.textContent = ""; prevEl.innerHTML = progressSvg(p);
  colorBox.appendChild(prevEl);
  colorBox.appendChild(h("p", { "class": "hint", text: pl.length > 1 ? "Pick your yarn colors and how many rows of each. The stripes repeat from the first row to the last." : "One color. Add another color to make stripes." }));
  pl.forEach(function (s, i) {
    var ci = h("input", { type: "color", value: s.c, "aria-label": "Color " + (i + 1), on: { input: function () { s.c = ci.value; savePlan(pl); prevEl.innerHTML = progressSvg(p); } } });
    ci.style.cssText = "width:44px;height:44px;padding:0;border:2px solid var(--line);border-radius:50%;background:none";
    var kids = [ci];
    if (pl.length > 1) {
      var n = h("input", { type: "number", min: "1", max: "2000", value: String(s.n), "aria-label": "Rows of color " + (i + 1), style: "width:80px", on: { change: function () { s.n = clampN(n.value, 1, 2000, 8); savePlan(pl); paintColors(); } } });
      kids.push(h("span", { "class": "hint", text: "rows" })); kids.push(n);
      kids.push(btn("×", function () { pl.splice(i, 1); savePlan(pl); paintColors(); }, "danger"));
    }
    colorBox.appendChild(h("div", { "class": "item sp" }, kids));
  });
  colorBox.appendChild(h("div", { "class": "row sp" }, [btn("Add another color", function () {
    if (pl.length === 1 && pl[0].n < 2) pl[0].n = 8;
    pl.push({ c: pl.length % 2 ? "#a9cde4" : "#741b38", n: pl[0].n }); savePlan(pl); paintColors();
  }, "primary")]));
  if (stash && stash.items && stash.items.length) {
    var chips = h("div", { "class": "row sp" });
    stash.items.forEach(function (y) {
      var b = btn(y.name, function () { if (pl.length === 1 && pl[0].n < 2) pl[0].n = 8; pl.push({ c: y.hex, n: pl[0].n }); savePlan(pl); paintColors(); });
      b.style.borderLeft = "14px solid " + y.hex; chips.appendChild(b);
    });
    colorBox.appendChild(h("p", { "class": "hint", text: "Add a color from your yarn stash:" })); colorBox.appendChild(chips);
  }
  if (shapeOf(p) === "slipper") {
    var ed = h("input", { type: "color", value: edgeOf(p), "aria-label": "Edge color", on: { input: function () { x.edge = ed.value; saveSoon(); renderExtrasLive(); prevEl.innerHTML = progressSvg(p); } } });
    ed.style.cssText = "width:44px;height:44px;padding:0;border:2px solid var(--line);border-radius:50%;background:none";
    colorBox.appendChild(h("div", { "class": "item sp" }, [ed, h("span", { "class": "hint", text: "Edge color (shows when the slipper is finished)" })]));
  }
  var full = h("input", { type: "checkbox", on: { change: function () { x.full = full.checked; saveSoon(); renderExtrasLive(); prevEl.innerHTML = progressSvg(p); } } }); full.checked = !!x.full;
  colorBox.appendChild(h("label", { "class": "chk" }, [full, h("span", { text: "Show the whole thing in full color" })]));
}
colorBox.parentNode.addEventListener("toggle", function () { if (cur && colorBox.parentNode.open) loadExtras().then(paintColors); });
progPic.addEventListener("click", function () { var d = colorBox.parentNode; d.open = true; loadExtras().then(paintColors); d.scrollIntoView({ behavior: "smooth", block: "start" }); });

/* say exactly which part you are on, and keep the preview in step */
var baseRel4 = renderExtrasLive;
renderExtrasLive = function () {
  baseRel4();
  if (!cur) return;
  var p = cur, idx = p.progress.idx, total = p.rows.length, hint = progPic.querySelector(".hint");
  if (hint) {
    var r = p.rows[Math.min(idx, total - 1)], sc = p.data.sections[r.si];
    hint.textContent = idx >= total ? "All rows worked. Tap the picture to change colors." : "Now: " + sc.name + ", row " + r.i + " of " + sc.rows.length + ". Faded = still to knit. Tap the picture to change colors.";
  }
  if (colorBox.parentNode.open) prevEl.innerHTML = progressSvg(p);
};

var baseParse5 = parseProject;
parseProject = function (o) {
  var p = baseParse5(o), s = o.x, x = X(p);
  if (s && typeof s === "object") {
    if (Array.isArray(s.plan)) x.plan = s.plan.slice(0, 20).filter(function (a) { return a && /^#[0-9a-f]{6}$/i.test(a.c) && isInt(a.n) && a.n >= 1 && a.n <= 2000; }).map(function (a) { return { c: a.c, n: a.n }; });
    if (!x.plan || !x.plan.length) delete x.plan;
    if (/^#[0-9a-f]{6}$/i.test(s.edge)) x.edge = s.edge;
    if (/^#[0-9a-f]{6}$/i.test(s.sole)) x.sole = s.sole;
    if (s.full === true) x.full = true;
  }
  return p;
};

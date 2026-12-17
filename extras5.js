"use strict";
/* Pattern photo as the progress picture: the yarn in the photo is recolored with your colors as you knit. Photos stay on this phone. */
var PIC = {};
function picId(p) { return p.id + ":pic"; }
function loadImg(blob) { return new Promise(function (res) { var u = URL.createObjectURL(blob), im = new Image(); im.onload = function () { URL.revokeObjectURL(u); res(im); }; im.onerror = function () { URL.revokeObjectURL(u); res(null); }; im.src = u; }); }
function shrinkTo(file, max) {
  return loadImg(file).then(function (im) {
    if (!im) return null;
    var k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = h("canvas"); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    return new Promise(function (res) { c.toBlob(function (b) { res(b); }, "image/jpeg", 0.88); });
  });
}
function toHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, hh = 0, s = 0;
  if (d) {
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60;
  }
  return [hh, s, l];
}
function fromHsl(hh, s, l) {
  var c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((hh / 60) % 2 - 1)), m = l - c / 2, r = 0, g = 0, b = 0;
  if (hh < 60) { r = c; g = x; } else if (hh < 120) { r = x; g = c; } else if (hh < 180) { g = c; b = x; } else if (hh < 240) { g = x; b = c; } else if (hh < 300) { r = x; b = c; } else { r = c; b = x; }
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}
function pack(r, g, b) { return (255 << 24) | (b << 16) | (g << 8) | r; }
function hexRgb(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
function hueDist(a, b) { var d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; }



/* the Sailor Slippers colour template: heel stripes, top stripes, then the sole, filled in knitting order for the foot you are on */
function slipperSplit(parts, w) {
  if (parts.length < 13 || parts.length > 18) return null;
  var sole = parts.filter(function (k) { return k.maxx - k.minx > 0.8 * w; })[0];
  if (!sole) return null;
  var rest = parts.filter(function (k) { return k !== sole; });
  var heel = rest.filter(function (k) { return k.minx < 0.08 * w && k.maxx - k.minx > 0.3 * w; }).sort(function (a, b) { return b.miny - a.miny; });
  var top = rest.filter(function (k) { return heel.indexOf(k) < 0; }).sort(function (a, b) { return a.minx - b.minx; });
  var collar = heel.length >= 4 ? heel.pop() : null;
  return heel.length >= 2 && top.length >= 6 ? { sole: sole, heel: heel, top: top, collar: collar } : null;
}
function footInfo(p) {
  var secs = p.data.sections, idx = p.progress.idx, wins = [];
  secs.forEach(function (sc, k) {
    var m = /^\s*(left|right)/i.exec(sc.name); if (!m) return;
    var key = m[1].toLowerCase(), wn = wins.filter(function (q) { return q.key === key; })[0];
    if (!wn) { wn = { key: key, a: p.starts[k], b: p.starts[k], heel: 0, top: 0, sole: 0 }; wins.push(wn); }
    wn.b = Math.max(wn.b, p.starts[k] + sc.rows.length);
    var kind = /heel/i.test(sc.name) ? "heel" : /sole/i.test(sc.name) ? "sole" : /top/i.test(sc.name) ? "top" : null; if (kind) wn[kind] += sc.rows.length;
  });
  if (!wins.length) return { a: 0, b: p.rows.length, heel: 0, top: 0, sole: 0, key: "" };
  var cur = wins.filter(function (q, i) { return idx < q.b + (i < wins.length - 1 ? 1 : 0); })[0] || wins[wins.length - 1];
  return cur;
}
function footFrac(p) { var f = footInfo(p), i = p.progress.idx; return i >= f.b ? 1 : Math.max(0, (i - f.a) / Math.max(1, f.b - f.a)); }
function slipperPrep(p, im, w, hgt, c, cx, px, lab, sl) {
  var x = X(p), fi = footInfo(p), tot = fi.heel + fi.top + fi.sole, hf = tot ? fi.heel / tot : 0.2, tf = tot ? fi.top / tot : 0.3;
  var pl = planOf(p), A = pl[0].c, B = (pl[1] || pl[0]).c, D = x.sole || A;
  var rng = {}, info = {}, q;
  function put(list, t0, t1, cols, dir) { list.forEach(function (k, j) { var span = (t1 - t0) / list.length; rng[k.id] = { a: t0 + j * span, b: t0 + (j + 1) * span, c: cols(j), dir: dir }; info[k.id] = k; }); }
  put(sl.heel, 0, hf, function (j) { return j % 2 ? B : A; }, "bt");
  put(sl.top, hf, hf + tf, function (j) { return j % 2 ? B : A; }, "bt");
  put([sl.sole], hf + tf, 1, function () { return D; }, "rl");
  if (sl.collar) { var ct = (fi.b - fi.a - 1) / Math.max(1, fi.b - fi.a); rng[sl.collar.id] = { a: ct, b: ct, c: edgeOf(p), dir: "bt" }; info[sl.collar.id] = sl.collar; }
  var idxs = [], ts = [], cols = [], i, n = w * hgt;
  for (i = 0; i < n; i++) {
    var r = rng[lab[i]]; if (!r) continue;
    var kk = info[lab[i]], u;
    if (r.dir === "rl") u = 1 - ((i % w) - kk.minx) / Math.max(1, kk.maxx - kk.minx); else u = 1 - (Math.floor(i / w) - kk.miny) / Math.max(1, kk.maxy - kk.miny);
    idxs.push(i); ts.push(r.a + Math.max(0, Math.min(1, u)) * (r.b - r.a)); var o = hexRgb(r.c); cols.push(pack(o[0], o[1], o[2]));
  }
  var m = idxs.length, gp = pack(236, 232, 236), gry = new Uint32Array(m).fill(gp), out = cx.createImageData(w, hgt); out.data.set(px);
  return { w: w, h: hgt, c: c, cx: cx, src: new Uint8ClampedArray(px), out: out, u32: new Uint32Array(out.data.buffer), idxs: Int32Array.from(idxs), ts: Float32Array.from(ts), col: Uint32Array.from(cols), gry: gry, hue: 0, count: m, lineart: true, slipper: true };
}

/* line drawings (like a pattern schematic): fill each enclosed shape; a hooded scarf's parts are filled in knitting order */
function prepLine(p, im, w, hgt, c, cx, src, px) {
  var n = w * hgt, i, lab = new Int32Array(n), stack = new Int32Array(n), comps = [], id = 0, sp, q, x0, y0;
  for (i = 0; i < n; i++) {
    if (lab[i] || (0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2]) < 140) continue;
    id++; var size = 0, miny = hgt, maxy = 0, minx = w, maxx = 0, border = false; sp = 0; stack[sp++] = i; lab[i] = id;
    while (sp) {
      q = stack[--sp]; size++; x0 = q % w; y0 = (q - x0) / w;
      if (y0 < miny) miny = y0; if (y0 > maxy) maxy = y0; if (x0 < minx) minx = x0; if (x0 > maxx) maxx = x0; if (x0 === 0 || y0 === 0 || x0 === w - 1 || y0 === hgt - 1) border = true;
      var nb = [x0 > 0 ? q - 1 : -1, x0 < w - 1 ? q + 1 : -1, y0 > 0 ? q - w : -1, y0 < hgt - 1 ? q + w : -1];
      for (var z = 0; z < 4; z++) { var m2 = nb[z]; if (m2 >= 0 && !lab[m2] && (0.3 * px[m2 * 4] + 0.59 * px[m2 * 4 + 1] + 0.11 * px[m2 * 4 + 2]) >= 140) { lab[m2] = id; stack[sp++] = m2; } }
    }
    comps.push({ id: id, size: size, miny: miny, maxy: maxy, minx: minx, maxx: maxx, border: border });
  }
  var parts = comps.filter(function (k) { return !k.border && k.size > n * 0.0012; }).sort(function (a, b) { return b.size - a.size; });
  var total = p.rows.length, pl = planOf(p), cyc = pl.reduce(function (a, s) { return a + Math.max(1, s.n); }, 0), hsl = pl.map(function (s) { var r = hexRgb(s.c); return toHsl(r[0], r[1], r[2]); });
  var rng = {}, k, sl = slipperSplit(parts, w);
  if (sl) return slipperPrep(p, im, w, hgt, c, cx, px, lab, sl);
  if (parts.length === 4) {
    var hr = hoodRange(p), a = hr[0], b = hr[1], g = parts[2].size / (parts[2].size + parts[3].size);
    rng[parts[0].id] = [a, b, "bt"]; rng[parts[1].id] = [b, 1, "tb"]; rng[parts[2].id] = [0, a * g, "bt"]; rng[parts[3].id] = [a * g, a, "bt"];
  } else {
    var lo = 1e9, hi = -1e9; parts.forEach(function (k2) { if (k2.miny < lo) lo = k2.miny; if (k2.maxy > hi) hi = k2.maxy; });
    parts.forEach(function (k2) { rng[k2.id] = [0, 1, "tb", lo, hi]; });
  }
  var info = {}; parts.forEach(function (k2) { info[k2.id] = k2; });
  var idxs = [], ts = [];
  for (i = 0; i < n; i++) {
    var r = rng[lab[i]]; if (!r) continue;
    var cm = info[lab[i]], y = Math.floor(i / w), lo2 = r[3] !== undefined ? r[3] : cm.miny, hi2 = r[4] !== undefined ? r[4] : cm.maxy, u = (y - lo2) / Math.max(1, hi2 - lo2);
    if (r[2] === "bt") u = 1 - u;
    idxs.push(i); ts.push(r[0] + Math.max(0, Math.min(1, u)) * (r[1] - r[0]));
  }
  var m = idxs.length, tsA = Float32Array.from(ts), col = new Uint32Array(m), gry = new Uint32Array(m), gp = pack(236, 232, 236);
  for (k = 0; k < m; k++) {
    var si = 0;
    if (pl.length > 1) { var r0 = Math.floor(tsA[k] * total) % cyc, acc = 0; for (si = 0; si < pl.length; si++) { acc += Math.max(1, pl[si].n); if (r0 < acc) break; } if (si >= pl.length) si = pl.length - 1; }
    var o = fromHsl(hsl[si][0], hsl[si][1], hsl[si][2]); col[k] = pack(o[0], o[1], o[2]); gry[k] = gp;
  }
  var out = cx.createImageData(w, hgt); out.data.set(px);
  return { w: w, h: hgt, c: c, cx: cx, src: new Uint8ClampedArray(px), out: out, u32: new Uint32Array(out.data.buffer), idxs: Int32Array.from(idxs), ts: tsA, col: col, gry: gry, hue: 0, count: m, lineart: true };
}

/* find the yarn pixels (the strongest color in the photo, or the spot you tapped), and decide when each one counts as knitted */
function prep(p, im) {
  var x = X(p), w = im.naturalWidth, hgt = im.naturalHeight, c = h("canvas"); c.width = w; c.height = hgt;
  var cx = c.getContext("2d", { willReadFrequently: true }); cx.drawImage(im, 0, 0);
  var src = cx.getImageData(0, 0, w, hgt), px = src.data, n = w * hgt, i, hue = x.picHue, minS = 0.4;
  var sat = 0; for (i = 0; i < n; i += 7) { var q0 = toHsl(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]); if (q0[1] > 0.4 && q0[2] > 0.12 && q0[2] < 0.9) sat++; }
  if (sat < n / 7 * 0.005) return prepLine(p, im, w, hgt, c, cx, src, px);
  if (typeof hue !== "number") {
    var bins = new Float32Array(36), sums = new Float32Array(36);
    for (i = 0; i < n; i += 3) { var q = toHsl(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]); if (q[1] > 0.4 && q[2] > 0.12 && q[2] < 0.9) { bins[Math.floor(q[0] / 10) % 36] += q[1]; sums[Math.floor(q[0] / 10) % 36] += q[1] * q[0]; } }
    var best = 0; for (i = 1; i < 36; i++) if (bins[i] > bins[best]) best = i;
    hue = bins[best] ? sums[best] / bins[best] : 0;
  }
  var idxs = [], ls = [], xs = [], ys = [], lSum = 0, k = 0;
  for (i = 0; i < n; i++) {
    var q2 = toHsl(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
    if (q2[1] > minS && q2[2] > 0.08 && q2[2] < 0.95 && hueDist(q2[0], hue) < 16) { idxs.push(i); ls.push(q2[2]); xs.push(i % w); ys.push(Math.floor(i / w)); lSum += q2[2]; }
  }
  var m = idxs.length, lM = m ? lSum / m : 0.5, dir = x.picDir || "lr", axis = dir === "lr" || dir === "rl" ? xs : ys, lo = 1e9, hi = -1e9;
  for (k = 0; k < m; k++) { if (axis[k] < lo) lo = axis[k]; if (axis[k] > hi) hi = axis[k]; }
  var span = Math.max(1, hi - lo), total = p.rows.length, pl = planOf(p), cyc = pl.reduce(function (a, s) { return a + Math.max(1, s.n); }, 0), hsl = pl.map(function (s) { var r = hexRgb(s.c); return toHsl(r[0], r[1], r[2]); });
  var ts = new Float32Array(m), col = new Uint32Array(m), gry = new Uint32Array(m);
  for (k = 0; k < m; k++) {
    var t = (axis[k] - lo) / span; if (dir === "rl" || dir === "bt") t = 1 - t; ts[k] = t;
    var si = 0;
    if (pl.length > 1) { var r0 = Math.floor(t * total) % cyc, acc = 0; for (si = 0; si < pl.length; si++) { acc += Math.max(1, pl[si].n); if (r0 < acc) break; } if (si >= pl.length) si = pl.length - 1; }
    var tg = hsl[si], l2 = Math.max(0.04, Math.min(0.96, ls[k] - lM + tg[2])), o = fromHsl(tg[0], tg[1], l2);
    col[k] = pack(o[0], o[1], o[2]);
    var pi = idxs[k] * 4, lum = 0.3 * px[pi] + 0.59 * px[pi + 1] + 0.11 * px[pi + 2], gv = Math.min(235, Math.round(lum * 0.42 + 125));
    gry[k] = pack(gv, gv, gv);
  }
  var out = cx.createImageData(w, hgt); out.data.set(px);
  return { w: w, h: hgt, c: c, cx: cx, src: new Uint8ClampedArray(px), out: out, u32: new Uint32Array(out.data.buffer), idxs: Int32Array.from(idxs), ts: ts, col: col, gry: gry, hue: hue, count: m };
}
function sigOf(p) { var x = X(p), f = p.rows ? footInfo(p) : {}; return JSON.stringify([planOf(p), x.picDir, x.picHue, p.rows ? p.rows.length : 0, x.sole, x.edge, f.a, f.b, f.heel, f.top, f.sole]); }
function getPrep(p) {
  var x = X(p); if (!x.pic) return Promise.resolve(null);
  if (!p.rows) expand(p);
  var e = PIC[p.id] || (PIC[p.id] = {}), sig = sigOf(p);
  if (e.d && e.sig === sig) return Promise.resolve(e.d);
  var imP = e.im ? Promise.resolve(e.im) : fileGet(picId(p)).then(function (rec) { return rec && rec.blob ? loadImg(rec.blob) : null; });
  return imP.then(function (im) { if (!im) return null; e.im = im; e.d = prep(p, im); e.sig = sig; return e.d; });
}
function drawPrep(p, d, canvas) {
  var x = X(p), total = p.rows.length, f = x.full ? 1 : d.slipper ? footFrac(p) : Math.min(1, p.progress.idx / total), k;
  for (k = 0; k < d.idxs.length; k++) d.u32[d.idxs[k]] = d.ts[k] <= f ? d.col[k] : d.gry[k];
  if (canvas.width !== d.w) { canvas.width = d.w; canvas.height = d.h; }
  canvas.getContext("2d").putImageData(d.out, 0, 0);
  var t = h("canvas"); t.width = 260; t.height = Math.round(260 * d.h / d.w); t.getContext("2d").drawImage(canvas, 0, 0, t.width, t.height);
  p._picUrl = t.toDataURL("image/jpeg", 0.7);
}
function paintPic(p, canvas) { return getPrep(p).then(function (d) { if (d && cur === p) drawPrep(p, d, canvas); return d; }); }

/* the picture on the project screen, project list and archive */
var baseSvg5 = progressSvg;
progressSvg = function (p) { var x = X(p); return x.picOn && x.pic && p._picUrl ? '<img class="pp" alt="" src="' + p._picUrl + '">' : baseSvg5(p); };
var picCanvas = h("canvas", { "class": "pcv", "aria-label": "Pattern photo, colored in as you knit" });
var baseRel5 = renderExtrasLive;
renderExtrasLive = function () {
  baseRel5();
  if (!cur) return;
  var x = X(cur), sv = progPic.querySelector("svg, img.pp"), p = cur;
  if (x.picOn && x.pic) {
    if (sv) sv.replaceWith(picCanvas);
    paintPic(p, picCanvas);
  }
};
var baseHome5 = renderHome;
renderHome = function () {
  baseHome5();
  var need = projects.filter(function (p) { return X(p).picOn && X(p).pic && !p._picUrl; });
  if (!need.length) return;
  Promise.all(need.map(function (p) { return getPrep(p).then(function (d) { if (d) drawPrep(p, d, h("canvas")); }); })).then(function () { if (!cur) renderHome(); });
};
var baseDel5 = dbDel;
dbDel = function (id) { delete PIC[id]; return fileDelete(id + ":pic").catch(function () {}).then(function () { return baseDel5(id); }); };

/* photo controls inside Colors and mock-up */
var DIRS = [["lr", "Left to right"], ["rl", "Right to left"], ["tb", "Top to bottom"], ["bt", "Bottom to top"]];
var baseColors5 = paintColors;
paintColors = function () {
  baseColors5();
  var p = cur; if (!p) return;
  var x = X(p), wrap = h("div", { "class": "card" });
  wrap.appendChild(h("h2", { text: "Pattern photo" }));
  wrap.appendChild(h("p", { "class": "hint", text: "Add a photo of the finished piece, like the one in your pattern. The yarn in the photo turns your colors as you knit. The photo stays on this phone." }));
  var pick = h("input", { type: "file", accept: "image/*", on: { change: function () {
    var f = pick.files[0]; if (!f) return;
    shrinkTo(f, 1100).then(function (blob) {
      if (!blob) return;
      filePut({ id: picId(p), blob: blob }).then(function () { x.pic = picId(p); x.picOn = true; delete x.picHue; delete PIC[p.id]; p._picUrl = null; saveSoon(); paintColors(); renderExtrasLive(); flashSaved(true); }, function () { flashSaved(false); });
    });
  } } });
  wrap.appendChild(h("div", { "class": "row sp" }, [h("label", { "class": "btn2 primary" }, [x.pic ? "Replace photo" : "Add a photo", pick])]));
  if (x.pic) {
    var on = h("input", { type: "checkbox", on: { change: function () { x.picOn = on.checked; saveSoon(); renderExtrasLive(); paintColors(); } } }); on.checked = !!x.picOn;
    wrap.appendChild(h("label", { "class": "chk" }, [on, h("span", { text: "Use the photo as my picture" })]));
    var dir = h("select", { "aria-label": "Fill direction", on: { change: function () { x.picDir = dir.value; saveSoon(); renderExtrasLive(); paintColors(); } } }, DIRS.map(function (d) { return h("option", { value: d[0], text: d[1] }); }));
    dir.value = x.picDir || "lr";
    wrap.appendChild(field("Color fills", dir));
    var cv = h("canvas", { "class": "pcv", "aria-label": "Pattern photo. Tap the yarn to choose what gets recolored." });
    wrap.appendChild(cv);
    if (cur && X(cur).pic) { var sc = h("input", { type: "color", value: x.sole || planOf(p)[0].c, "aria-label": "Sole color", on: { input: function () { x.sole = sc.value; saveSoon(); renderExtrasLive(); } } }); sc.style.cssText = "width:44px;height:44px;padding:0;border:2px solid var(--line);border-radius:50%;background:none"; var ec = h("input", { type: "color", value: edgeOf(p), "aria-label": "I-cord color", on: { input: function () { x.edge = ec.value; saveSoon(); renderExtrasLive(); } } }); ec.style.cssText = sc.style.cssText; wrap.appendChild(h("div", { "class": "item sp slonly", hidden: "" }, [sc, h("span", { "class": "hint", text: "Sole color" }), ec, h("span", { "class": "hint", text: "I-cord color" })])); }
    var note = h("p", { "class": "hint", text: "Tap the yarn in the photo if the wrong part changed color." });
    wrap.appendChild(note);
    paintPic(p, cv).then(function (d) { if (d && d.slipper) { note.textContent = "Heel stripes, top stripes, then the sole fill in for the foot you are on, and the i-cord edge colors in on the last row of each foot, when you add it. Stripes alternate your first two colors."; var sl2 = wrap.querySelector(".slonly"); if (sl2) sl2.hidden = false; } else if (d && d.lineart) note.textContent = "This is a drawing, so each part of it fills in as you knit that part of the pattern."; else if (d && !d.count) note.textContent = "I could not find the yarn. Tap it in the photo."; });
    cv.addEventListener("click", function (ev) {
      getPrep(p).then(function (d) {
        if (!d) return;
        var r = cv.getBoundingClientRect(), cx0 = Math.round((ev.clientX - r.left) / r.width * d.w), cy0 = Math.round((ev.clientY - r.top) / r.height * d.h), sr = 0, sg = 0, sb = 0, c = 0, a, b2;
        for (a = -3; a <= 3; a++) for (b2 = -3; b2 <= 3; b2++) { var xx = cx0 + a, yy = cy0 + b2; if (xx >= 0 && yy >= 0 && xx < d.w && yy < d.h) { var o = (yy * d.w + xx) * 4; sr += d.src[o]; sg += d.src[o + 1]; sb += d.src[o + 2]; c++; } }
        var q = toHsl(sr / c, sg / c, sb / c);
        if (q[1] < 0.3) { note.textContent = "That spot is not a strong color. Tap the brightest part of the yarn."; return; }
        x.picHue = q[0]; saveSoon(); paintColors(); renderExtrasLive();
      });
    });
    wrap.appendChild(h("div", { "class": "row sp" }, [btn("Remove photo", function () {
      if (!confirm("Remove the photo?")) return;
      fileDelete(picId(p)); delete PIC[p.id]; p._picUrl = null; delete x.pic; delete x.picOn; delete x.picHue; saveSoon(); paintColors(); renderExtrasLive();
    }, "danger")]));
  }
  colorBox.appendChild(wrap);
};

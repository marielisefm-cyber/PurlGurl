"use strict";
/* Trace a pattern photo into a coloring-book line drawing, so it fills in cleanly as you knit. */
(function () {
var W0 = 760, TONES = 5;

function boxBlur(src, w, h, r, times) {
  var out = new Uint8ClampedArray(src.length), tmp = new Uint8ClampedArray(src.length), a = src, b, x, y, c, i, s, n, k;
  for (k = 0; k < times; k++) {
    for (y = 0; y < h; y++) for (c = 0; c < 3; c++) {
      s = 0; n = 0;
      for (x = -r; x <= r; x++) { i = Math.min(w - 1, Math.max(0, x)); s += a[(y * w + i) * 4 + c]; n++; }
      for (x = 0; x < w; x++) {
        tmp[(y * w + x) * 4 + c] = s / n;
        var add = Math.min(w - 1, x + r + 1), sub = Math.max(0, x - r);
        s += a[(y * w + add) * 4 + c] - a[(y * w + sub) * 4 + c];
      }
    }
    for (x = 0; x < w; x++) for (c = 0; c < 3; c++) {
      s = 0; n = 0;
      for (y = -r; y <= r; y++) { i = Math.min(h - 1, Math.max(0, y)); s += tmp[(i * w + x) * 4 + c]; n++; }
      for (y = 0; y < h; y++) {
        out[(y * w + x) * 4 + c] = s / n;
        var ad = Math.min(h - 1, y + r + 1), sb = Math.max(0, y - r);
        s += tmp[(ad * w + x) * 4 + c] - tmp[(sb * w + x) * 4 + c];
      }
    }
    a = out.slice(); b = a;
  }
  return a;
}
function otsu(hist, total) {
  var sum = 0, i, sB = 0, wB = 0, best = 0, th = 128, wF, mB, mF, between;
  for (i = 0; i < 256; i++) sum += i * hist[i];
  for (i = 0; i < 256; i++) {
    wB += hist[i]; if (!wB) continue;
    wF = total - wB; if (!wF) break;
    sB += i * hist[i]; mB = sB / wB; mF = (sum - sB) / wF;
    between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) { best = between; th = i; }
  }
  return th;
}
/* label every pixel with the nearest of k colors */
function quantize(px, n, k) {
  var cen = [], i, c, step = Math.max(1, Math.floor(n / 4000));
  for (i = 0; i < k; i++) { var p = Math.floor(n * (i + 0.5) / k) * 4; cen.push([px[p], px[p + 1], px[p + 2]]); }
  var lab = new Uint8Array(n), it, sums, cnt, best, bd, d, dr, dg, db;
  for (it = 0; it < 10; it++) {
    sums = []; cnt = new Float64Array(k);
    for (i = 0; i < k; i++) sums.push([0, 0, 0]);
    for (i = 0; i < n; i += step) {
      best = 0; bd = 1e12;
      for (c = 0; c < k; c++) {
        dr = px[i * 4] - cen[c][0]; dg = px[i * 4 + 1] - cen[c][1]; db = px[i * 4 + 2] - cen[c][2];
        d = dr * dr + dg * dg + db * db; if (d < bd) { bd = d; best = c; }
      }
      sums[best][0] += px[i * 4]; sums[best][1] += px[i * 4 + 1]; sums[best][2] += px[i * 4 + 2]; cnt[best]++;
    }
    for (c = 0; c < k; c++) if (cnt[c]) cen[c] = [sums[c][0] / cnt[c], sums[c][1] / cnt[c], sums[c][2] / cnt[c]];
  }
  for (i = 0; i < n; i++) {
    best = 0; bd = 1e12;
    for (c = 0; c < k; c++) {
      dr = px[i * 4] - cen[c][0]; dg = px[i * 4 + 1] - cen[c][1]; db = px[i * 4 + 2] - cen[c][2];
      d = dr * dr + dg * dg + db * db; if (d < bd) { bd = d; best = c; }
    }
    lab[i] = best;
  }
  return lab;
}
function modeFilter(lab, w, h, r, times) {
  var out = new Uint8Array(lab.length), src = lab, t, x, y, dx, dy, cnt = new Uint16Array(16), i, bi, bv, v;
  for (t = 0; t < times; t++) {
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      cnt.fill(0);
      for (dy = -r; dy <= r; dy++) for (dx = -r; dx <= r; dx++) {
        var yy = Math.min(h - 1, Math.max(0, y + dy)), xx = Math.min(w - 1, Math.max(0, x + dx));
        cnt[src[yy * w + xx]]++;
      }
      bi = 0; bv = -1;
      for (i = 0; i < 16; i++) if (cnt[i] > bv) { bv = cnt[i]; bi = i; }
      out[y * w + x] = bi;
    }
    src = out.slice();
  }
  return src;
}
/* biggest blob of a binary mask, with small holes filled */
function tidyMask(mask, w, h) {
  var n = w * h, seen = new Int32Array(n).fill(-1), id = 0, sizes = [], stack = [], i, best = -1, bs = 0;
  for (i = 0; i < n; i++) {
    if (!mask[i] || seen[i] >= 0) continue;
    stack.length = 0; stack.push(i); seen[i] = id; var s = 0;
    while (stack.length) {
      var p = stack.pop(); s++;
      var x = p % w, y = (p / w) | 0;
      if (x > 0 && mask[p - 1] && seen[p - 1] < 0) { seen[p - 1] = id; stack.push(p - 1); }
      if (x < w - 1 && mask[p + 1] && seen[p + 1] < 0) { seen[p + 1] = id; stack.push(p + 1); }
      if (y > 0 && mask[p - w] && seen[p - w] < 0) { seen[p - w] = id; stack.push(p - w); }
      if (y < h - 1 && mask[p + w] && seen[p + w] < 0) { seen[p + w] = id; stack.push(p + w); }
    }
    sizes.push(s); if (s > bs) { bs = s; best = id; }
    id++;
  }
  var out = new Uint8Array(n);
  if (best < 0) { out.fill(1); return out; }
  for (i = 0; i < n; i++) out[i] = seen[i] === best ? 1 : 0;
  /* fill holes smaller than 0.4% of the piece */
  var hseen = new Int32Array(n).fill(-1), hid = 0, groups = [];
  for (i = 0; i < n; i++) {
    if (out[i] || hseen[i] >= 0) continue;
    stack.length = 0; stack.push(i); hseen[i] = hid; var g = [i], touches = false;
    while (stack.length) {
      var q = stack.pop(), qx = q % w, qy = (q / w) | 0;
      if (qx === 0 || qy === 0 || qx === w - 1 || qy === h - 1) touches = true;
      var nb = [qx > 0 ? q - 1 : -1, qx < w - 1 ? q + 1 : -1, qy > 0 ? q - w : -1, qy < h - 1 ? q + w : -1];
      for (var z = 0; z < 4; z++) { var r2 = nb[z]; if (r2 >= 0 && !out[r2] && hseen[r2] < 0) { hseen[r2] = hid; g.push(r2); stack.push(r2); } }
    }
    groups.push({ g: g, touches: touches }); hid++;
  }
  groups.forEach(function (o) { if (!o.touches && o.g.length < bs * 0.004) o.g.forEach(function (p) { out[p] = 1; }); });
  return out;
}
function despeckle(ink, w, h, minPix) {
  var n = w * h, seen = new Uint8Array(n), stack = [], out = new Uint8Array(n), i;
  for (i = 0; i < n; i++) {
    if (!ink[i] || seen[i]) continue;
    stack.length = 0; stack.push(i); seen[i] = 1; var g = [i];
    while (stack.length) {
      var p = stack.pop(), x = p % w, y = (p / w) | 0, d, nb = [];
      for (d = -1; d <= 1; d++) for (var e = -1; e <= 1; e++) {
        var xx = x + d, yy = y + e;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        var q = yy * w + xx; if (ink[q] && !seen[q]) { seen[q] = 1; g.push(q); stack.push(q); }
      }
    }
    if (g.length >= minPix) for (var k = 0; k < g.length; k++) out[g[k]] = 1;
  }
  return out;
}

/* the algorithm: photo in, line drawing out */
function traceToLines(img) {
  var w = Math.min(W0, img.width), h = Math.max(1, Math.round(img.height * w / img.width));
  var cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  var cx = cv.getContext("2d", { willReadFrequently: true });
  cx.drawImage(img, 0, 0, w, h);
  var data = cx.getImageData(0, 0, w, h), n = w * h;
  var sm = boxBlur(data.data, w, h, 2, 3);

  /* the piece: how far each pixel is from the colour in the corners */
  var m = Math.max(4, Math.min(w, h) >> 4), acc = [[], [], []], i, x, y, c;
  for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
    if ((x < m || x >= w - m) && (y < m || y >= h - m)) {
      i = (y * w + x) * 4; acc[0].push(sm[i]); acc[1].push(sm[i + 1]); acc[2].push(sm[i + 2]);
    }
  }
  var bg = acc.map(function (a) { a.sort(function (p, q) { return p - q; }); return a[a.length >> 1] || 255; });
  var dist = new Uint8ClampedArray(n), hist = new Float64Array(256), mx = 1;
  for (i = 0; i < n; i++) {
    var dr = sm[i * 4] - bg[0], dg = sm[i * 4 + 1] - bg[1], db = sm[i * 4 + 2] - bg[2];
    var d = Math.sqrt(dr * dr + dg * dg + db * db); if (d > mx) mx = d; dist[i] = d;
  }
  for (i = 0; i < n; i++) { dist[i] = Math.round(255 * dist[i] / mx); hist[dist[i]]++; }
  var th = otsu(hist, n), mask = new Uint8Array(n), on = 0;
  for (i = 0; i < n; i++) { mask[i] = dist[i] > th ? 1 : 0; on += mask[i]; }
  if (on < n * 0.05 || on > n * 0.97) mask.fill(1); else mask = tidyMask(mask, w, h);

  /* flatten to a few tones, then draw the borders between them */
  var lab = modeFilter(quantize(sm, n, TONES), w, h, 2, 2);
  var ink = new Uint8Array(n);
  for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
    i = y * w + x; if (!mask[i]) continue;
    if ((x > 0 && lab[i - 1] !== lab[i]) || (y > 0 && lab[i - w] !== lab[i])) ink[i] = 1;
  }
  ink = despeckle(ink, w, h, Math.max(24, Math.round(n * 0.0007)));
  /* the outline of the piece */
  for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
    i = y * w + x; if (!mask[i]) continue;
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1 ||
      !mask[i - 1] || !mask[i + 1] || !mask[i - w] || !mask[i + w]) ink[i] = 1;
  }
  /* thicken a touch so the fill has a clean border */
  var thick = new Uint8Array(n);
  for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
    i = y * w + x;
    if (ink[i] || (x < w - 1 && ink[i + 1]) || (y < h - 1 && ink[i + w])) thick[i] = 1;
  }
  var out = cx.createImageData(w, h);
  for (i = 0; i < n; i++) {
    var v = thick[i] ? 32 : 255;
    out.data[i * 4] = v; out.data[i * 4 + 1] = v; out.data[i * 4 + 2] = v; out.data[i * 4 + 3] = 255;
  }
  cx.putImageData(out, 0, 0);
  return cv;
}
function blobOf(canvas) {
  return new Promise(function (ok, no) { canvas.toBlob(function (b) { b ? ok(b) : no(new Error("no blob")); }, "image/png"); });
}
window.traceBlob = function (blob) {
  return new Promise(function (ok, no) {
    var url = URL.createObjectURL(blob), im = new Image();
    im.onload = function () {
      try { var cv = traceToLines(im); URL.revokeObjectURL(url); blobOf(cv).then(ok, no); }
      catch (e) { URL.revokeObjectURL(url); no(e); }
    };
    im.onerror = function () { URL.revokeObjectURL(url); no(new Error("could not read that picture")); };
    im.src = url;
  });
};
})();

/* Every pattern photo becomes a line drawing, unless you ask for the photo itself. */
(function () {
function projOf(id) { for (var i = 0; i < projects.length; i++) if (picId(projects[i]) === id) return projects[i]; return null; }
function photoId(p) { return p.id + ":photo"; }
function refresh(p) {
  try { delete PIC[p.id]; } catch (e) {}
  p._picUrl = null;
  try { paintColors(); } catch (e) {}
  try { renderExtrasLive(); } catch (e) {}
  if ($("proj").hidden) renderHome();
}
var basePut15 = filePut;
filePut = function (rec) {
  var p = rec && rec.blob && !rec._traced ? projOf(String(rec.id)) : null;
  if (!p || !window.traceBlob || X(p).noTrace) return basePut15(rec);
  var original = rec.blob;
  return basePut15(rec).then(function (r) {
    basePut15({ id: photoId(p), blob: original, _traced: true });
    window.traceBlob(original).then(function (lines) {
      if (projects.indexOf(p) < 0 || !X(p).pic) return; /* deleted while it was being traced */
      return basePut15({ id: picId(p), blob: lines, _traced: true }).then(function () {
        X(p).traced = 1; saveSoon(); refresh(p); flashSaved(true);
      });
    }, function () { X(p).traced = 0; });
    return r;
  });
};
/* the original photo goes when the picture does: on Remove photo, and when the project is deleted */
var baseFileDel15 = fileDelete;
fileDelete = function (id) {
  var m = /^(.+):pic$/.exec(String(id));
  return m ? baseFileDel15(m[1] + ":photo").then(function () { return baseFileDel15(id); }) : baseFileDel15(id);
};
/* a switch between the drawing and the photo, on the Pattern photo card */
var baseLive15 = renderExtrasLive;
renderExtrasLive = function () {
  baseLive15();
  var p = cur; if (!p) return;
  var x = X(p), cards = document.querySelectorAll("#proj .card");
  for (var i = 0; i < cards.length; i++) {
    var hd = cards[i].querySelector("h2");
    if (!hd || hd.textContent !== "Pattern photo" || cards[i].querySelector(".tracerow")) continue;
    if (!x.pic) break;
    var row = h("div", { "class": "row tracerow" });
    row.appendChild(btn(x.noTrace ? "Trace it into a line drawing" : "Use the photo instead", function () {
      var want = !X(p).noTrace;
      fileGet(want ? photoId(p) : photoId(p)).then(function (rec) {
        var src = rec && rec.blob;
        if (!src) { alert("The original photo is not on this phone."); return; }
        if (want) { X(p).noTrace = 1; basePut15({ id: picId(p), blob: src, _traced: true }).then(function () { saveSoon(); refresh(p); }); }
        else { delete X(p).noTrace; window.traceBlob(src).then(function (l) { basePut15({ id: picId(p), blob: l, _traced: true }).then(function () { X(p).traced = 1; saveSoon(); refresh(p); }); }); }
      });
    }));
    row.appendChild(h("span", { "class": "hint", text: x.noTrace ? "Showing your photo." : "Traced into a drawing so the colors read clearly." }));
    cards[i].appendChild(row);
    break;
  }
};
})();

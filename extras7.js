"use strict";
/* Parts list: every section of the pattern with where you are in it. Tap a part to jump to it; the app remembers where you left each one. */
function partStart(p, si) { for (var i = 0; i < p.rows.length; i++) if (p.rows[i].si === si) return i; return 0; }
function partLen(p, si) { return p.data.sections[si].rows.length; }
function partNote(p) {
  var x = X(p), pos = x.park || (x.park = {}), fin = x.fin || (x.fin = {}), idx = p.progress.idx, total = p.rows.length;
  var c = idx >= total ? -1 : p.rows[idx].si, ch = false;
  p.data.sections.forEach(function (sec, si) {
    var len = sec.rows.length;
    if (c === -1) { if (!fin[si]) { fin[si] = 1; pos[si] = len; ch = true; } return; }
    if (si === c) {
      var v = idx - partStart(p, si);
      if (pos[si] !== v) { pos[si] = v; ch = true; }
    } else if (si < c && pos[si] === undefined) { pos[si] = len; fin[si] = 1; ch = true; }
  });
  if (c >= 0) { for (var s = 0; s < c; s++) { /* passing a part in order finishes it */ if (!fin[s] && pos[s] >= partLen(p, s)) { fin[s] = 1; ch = true; } } }
  return ch;
}
function partState(p, si) {
  var x = X(p), pos = x.park || {}, fin = x.fin || {}, len = partLen(p, si), v = pos[si] || 0;
  if (fin[si] || v >= len) return { done: true, v: len, len: len };
  return { done: false, v: v, len: len };
}
var partsBox = h("section", { "class": "partsbox" }, [h("h2", { text: "Parts" })]);
var partsList = h("div", { "class": "plst" });
partsBox.appendChild(partsList);
nextList.parentNode.parentNode.insertBefore(partsBox, nextList.parentNode.nextSibling);
(function () {
  var st = document.createElement("style");
  st.textContent = ".plst{display:flex;flex-direction:column;gap:8px}.pitem{display:block;width:100%;text-align:left;border:2px solid transparent;border-radius:14px;padding:10px 12px;background:var(--card,#fff);box-shadow:0 1px 4px rgba(0,0,0,.08);font:inherit;color:inherit;cursor:pointer}.pitem.on{border-color:var(--accent,#8c2a3b)}.pitem .pn{display:flex;justify-content:space-between;gap:8px;font-weight:700;font-size:15px}.pitem .pw{font-weight:500;font-size:13px;opacity:.7;white-space:nowrap}.pitem .pb{height:7px;border-radius:4px;background:rgba(0,0,0,.09);margin-top:7px;overflow:hidden}.pitem .pb i{display:block;height:100%;background:var(--accent,#8c2a3b);border-radius:4px}";
  document.head.appendChild(st);
})();
function goPart(si) {
  var p = cur, len = partLen(p, si), s = partState(p, si), start = partStart(p, si);
  var n = s.done ? start + len - 1 : start + s.v;
  if (n === p.progress.idx) return;
  setIdx(n);
  try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) {}
}
function paintParts() {
  var p = cur;
  if (!p) return;
  var secs = p.data.sections, many = secs.length > 1;
  partsBox.hidden = !many;
  if (!many) return;
  var idx = p.progress.idx, c = idx >= p.rows.length ? -1 : p.rows[idx].si;
  partsList.textContent = "";
  secs.forEach(function (sec, si) {
    var s = partState(p, si), what = s.done ? "Done" : s.v === 0 ? "Not started" : "Row " + (si === c ? idx - partStart(p, si) + 1 : s.v + 1) + " of " + s.len;
    var b = h("button", { "class": "pitem" + (si === c ? " on" : ""), type: "button", on: { click: function () { goPart(si); } } }, [
      h("div", { "class": "pn" }, [h("span", { text: sec.name }), h("span", { "class": "pw", text: what })]),
      h("div", { "class": "pb" }, [h("i", { style: "width:" + Math.round(s.v / s.len * 100) + "%" })])
    ]);
    partsList.appendChild(b);
  });
}
var baseRender7 = render;
render = function () {
  var ch = cur ? partNote(cur) : false;
  baseRender7();
  paintParts();
  if (ch) saveSoon();
};
var baseParse7 = parseProject;
parseProject = function (o) {
  var p = baseParse7(o), s = o.x, x = X(p), n = p.data.sections.length;
  if (s && typeof s === "object") {
    ["park", "fin"].forEach(function (k) {
      var src = s[k];
      if (!src || typeof src !== "object") return;
      var out = {};
      Object.keys(src).forEach(function (key) { var i = +key, v = src[key]; if (isInt(i) && i >= 0 && i < n && isInt(v) && v >= 0 && v <= p.data.sections[i].rows.length) out[i] = v; });
      x[k] = out;
    });
  }
  return p;
};

"use strict";
/* Stash tab (yarn, patterns, needles), project board, star ratings and a finished-project photo. Everything stays on this phone. */

/* ---------- small helpers ---------- */
function stars(v, set) {
  var w = h("span", { "class": "stars" });
  for (var i = 1; i <= 5; i++) (function (i) {
    w.appendChild(h("button", { type: "button", "class": "star" + (i <= v ? " on" : ""), "aria-label": i + (i === 1 ? " star" : " stars"), text: i <= v ? "\u2605" : "\u2606", on: { click: function () { set(i === v ? 0 : i); } } }));
  })(i);
  return w;
}
function starText(v) { return v ? "\u2605\u2605\u2605\u2605\u2605".slice(0, v) + "\u2606\u2606\u2606\u2606\u2606".slice(0, 5 - v) : ""; }
function seg(items, value, pick) {
  return h("div", { "class": "seg", role: "tablist" }, items.map(function (it) {
    return h("button", { type: "button", role: "tab", "aria-selected": String(it[0] === value), text: it[1], on: { click: function () { pick(it[0]); } } });
  }));
}
(function () {
  var st = document.createElement("style");
  st.textContent = ".seg{display:flex;gap:4px;background:var(--surface);border:2px solid var(--line);border-radius:99px;padding:4px;margin:0 0 12px}.seg button{flex:1;border:0;background:none;color:var(--ink);border-radius:99px;min-height:38px;font-weight:700;font-size:14px}.seg button[aria-selected=true]{background:var(--accent);color:var(--accent-ink)}" +
    ".stars{display:inline-flex}.star{border:0;background:none;font-size:28px;line-height:1;min-width:40px;min-height:44px;padding:0;color:var(--muted,#a77)}.star.on{color:var(--accent)}" +
    ".ptiles{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 12px}.ptiles div{border:2px solid var(--line);border-radius:16px;padding:8px 12px;background:var(--surface)}.ptiles b{display:block;font-size:24px}.ptiles span{font-size:12px;opacity:.75}" +
    ".tagp{display:inline-block;font-size:12px;font-weight:700;border-radius:99px;padding:2px 10px;background:var(--pear,#8a9a5b);color:#fff;margin:4px 6px 0 0}.tagp.alt{background:var(--accent)}" +
    ".board{display:flex;gap:10px;overflow-x:auto;padding:2px 2px 12px;scroll-snap-type:x proximity}.bcol{flex:0 0 78%;max-width:300px;scroll-snap-align:start;border:2px solid var(--line);border-radius:20px;padding:10px;background:var(--surface)}.bcol h3{margin:0 0 8px;font-size:15px;display:flex;justify-content:space-between}.bcard{border:2px solid var(--line);border-radius:14px;padding:8px 10px;background:#fff;margin:0 0 8px}.bcard .bn{display:block;width:100%;text-align:left;border:0;background:none;font:inherit;font-weight:700;color:inherit;padding:0 0 4px}.bcard .pb{height:6px;background:rgba(0,0,0,.09);border-radius:4px;overflow:hidden;margin:2px 0 6px}.bcard .pb i{display:block;height:100%;background:var(--accent)}.bcard select{width:100%;min-height:38px;font-size:14px}" +
    ".finpic{display:block;width:100%;max-height:360px;object-fit:cover;border-radius:16px;margin:8px 0;border:2px solid var(--line)}.ydin{width:100%;margin-top:6px}";
  document.head.appendChild(st);
})();

/* ---------- pattern library and yarn yardages (saved on this phone) ---------- */
var lib = { id: "__library", pats: [], yd: {} }, libReady = null, libLoaded = false;
function loadLib() {
  if (!libReady) libReady = fileGet("__library").then(function (r) { if (r) lib = r; lib.pats = lib.pats || []; lib.yd = lib.yd || {}; libLoaded = true; }, function () { libLoaded = true; });
  return libReady;
}
function saveLib() { return filePut(lib).then(function () { flashSaved(true); }, function () { flashSaved(false); }); }
function ydOf(y) { return +lib.yd[y.id] || 0; }
function freeSk(y) { return Math.max(0, y.n - allocOf(y.id)); }

/* ---------- needle sizes: metric, US, UK ---------- */
var NEEDLES = [[2.0, "0", "14"], [2.25, "1", "13"], [2.5, "1.5", null], [2.75, "2", "12"], [3.0, "2.5", "11"], [3.25, "3", "10"], [3.5, "4", "9"], [3.75, "5", "9"], [4.0, "6", "8"], [4.5, "7", "7"], [5.0, "8", "6"], [5.5, "9", "5"], [6.0, "10", "4"], [6.5, "10.5", "3"], [7.0, "10.75", "2"], [7.5, null, "1"], [8.0, "11", "0"], [9.0, "13", "00"], [10.0, "15", "000"], [12.0, "17", null], [15.0, "19", null], [19.0, "35", null], [25.0, "50", null]];
var conv = { from: 0, to: 1, row: 8 };
function nlabel(r, sys) {
  var v = r[sys]; if (v === null) return null;
  return sys === 0 ? v.toFixed(v % 0.5 ? 2 : 1).replace(/(\.\d)0$/, "$1") + " mm" : (sys === 1 ? "US " : "UK ") + v;
}
function convCard() {
  var names = ["metric", "US", "UK"], card = h("div", { "class": "card" });
  card.appendChild(h("h2", { text: "Needle size converter" }));
  card.appendChild(h("p", { "class": "hint", text: "The size the pattern uses" }));
  card.appendChild(h("div", { "class": "row" }, names.map(function (n, i) {
    return h("button", { type: "button", "class": "btn2" + (conv.from === i ? " primary" : ""), text: n, on: { click: function () { conv.from = i; if (NEEDLES[conv.row][i] === null) conv.row = NEEDLES.findIndex(function (r) { return r[i] !== null; }); paintYarn(); } } });
  })));
  var seen = {}, chips = h("div", { "class": "row", style: "flex-wrap:wrap" });
  NEEDLES.forEach(function (r, ri) {
    var lab = nlabel(r, conv.from); if (!lab || seen[lab]) return; seen[lab] = 1;
    var on = NEEDLES[conv.row] && nlabel(NEEDLES[conv.row], conv.from) === lab;
    chips.appendChild(h("button", { type: "button", "class": "btn2" + (on ? " primary" : ""), text: lab, on: { click: function () { conv.row = ri; paintYarn(); } } }));
  });
  card.appendChild(chips);
  card.appendChild(h("p", { "class": "hint", text: "Show it as" }));
  card.appendChild(h("div", { "class": "row" }, names.map(function (n, i) {
    return h("button", { type: "button", "class": "btn2" + (conv.to === i ? " primary" : ""), text: n, on: { click: function () { conv.to = i; paintYarn(); } } });
  })));
  var r = NEEDLES[conv.row], out = nlabel(r, conv.to);
  card.appendChild(h("p", { "class": "instr", role: "status", text: out ? nlabel(r, conv.from) + " = " + out : "No matching size in " + names[conv.to] + " for " + nlabel(r, conv.from) + "." }));
  card.appendChild(h("p", { "class": "hint", text: "All three: " + [0, 1, 2].map(function (s) { return nlabel(r, s) || "no " + names[s] + " size"; }).join(" \u00b7 ") + ". These are the usual matches; always check your gauge." }));
  return card;
}

/* ---------- Stash tab: yarn, patterns, needles ---------- */
var stashTab = "yarn";
Array.prototype.forEach.call(tabs.children, function (b) { if (b.getAttribute("data-t") === "yarn") b.textContent = "Stash"; });
var baseYarn8 = paintYarn;
function haveYarnFor(pt) {
  if (!(pt.yd > 0) || !pt.weight) return false;
  var w = pt.weight.toLowerCase(), have = 0;
  stash.items.forEach(function (y) { if (y.weight && y.weight.toLowerCase().indexOf(w) >= 0) have += freeSk(y) * ydOf(y); });
  return have >= pt.yd;
}
function projectsFor(pt) {
  var n = pt.name.toLowerCase();
  return projects.filter(function (p) { var q = p.name.toLowerCase(); return q.indexOf(n) >= 0 || n.indexOf(q) >= 0; });
}
function paintPatterns(el) {
  var pats = lib.pats, made = 0, hook = 0, yarnOk = 0;
  pats.forEach(function (pt) {
    var ps = projectsFor(pt);
    if (ps.some(function (p) { return statusOf(p) === "Done"; })) made++;
    if (ps.some(function (p) { return statusOf(p) === "In progress"; })) hook++;
    if (haveYarnFor(pt)) yarnOk++;
  });
  el.appendChild(h("div", { "class": "ptiles" }, [["Patterns", pats.length], ["You have the yarn for", yarnOk], ["Made so far", made], ["On the hook", hook]].map(function (t) { return h("div", {}, [h("b", { text: t[1] }), h("span", { text: t[0] })]); })));
  pats.slice().sort(function (a, b) { return (b.fav ? 1 : 0) - (a.fav ? 1 : 0); }).forEach(function (pt) {
    var meta = [pt.designer, pt.weight, pt.needle ? pt.needle + " mm" : "", pt.yd ? pt.yd + " yd" : "", pt.where ? "Kept: " + pt.where : ""].filter(Boolean).join(" \u00b7 ");
    var ps = projectsFor(pt), tags = h("div", {});
    if (haveYarnFor(pt)) tags.appendChild(h("span", { "class": "tagp", text: "You have the yarn" }));
    if (ps.some(function (p) { return statusOf(p) === "In progress"; })) tags.appendChild(h("span", { "class": "tagp alt", text: "On the hook" }));
    if (ps.some(function (p) { return statusOf(p) === "Done"; })) tags.appendChild(h("span", { "class": "tagp alt", text: "Made it" }));
    el.appendChild(h("div", { "class": "card" }, [
      h("div", { "class": "item", style: "flex-direction:row" }, [
        btn(pt.fav ? "\u2605" : "\u2606", function () { pt.fav = !pt.fav; saveLib(); paintYarn(); }),
        h("span", { "class": "pinfo" }, [h("b", { text: pt.name }), h("span", { "class": "hint", text: meta })]),
        btn("\u00d7", function () { if (confirm("Remove " + pt.name + " from the library?")) { lib.pats.splice(lib.pats.indexOf(pt), 1); saveLib(); paintYarn(); } }, "danger")]),
      tags,
      h("div", { "class": "item", style: "flex-direction:row;align-items:center" }, [h("span", { "class": "hint", text: "Pattern rating" }), stars(pt.rating || 0, function (v) { pt.rating = v; saveLib(); paintYarn(); })])]));
  });
  var nm = input("text", "Pattern name"), de = input("text", "Designer"), wt = input("text", "Yarn weight (DK, worsted)"), nd = input("number", "Needle size (mm)"), yd = input("number", "Yards it takes"), wh = input("text", "Where it is kept (folder, Ravelry)");
  el.appendChild(h("div", { "class": "card" }, [h("h2", { text: "Add a pattern" }), nm, de, wt, h("div", { "class": "row" }, [nd, yd]), wh,
    btn("Add to library", function () {
      if (!nm.value.trim()) { nm.focus(); return; }
      lib.pats.push({ id: uid(), name: nm.value.trim().slice(0, 80), designer: de.value.trim().slice(0, 80), weight: wt.value.trim().slice(0, 40), needle: Math.max(0, +nd.value || 0) || "", yd: Math.max(0, parseInt(yd.value, 10) || 0), where: wh.value.trim().slice(0, 80), fav: false, rating: 0 });
      saveLib(); paintYarn();
    }, "primary")]));
  var missing = projects.filter(function (p) { return !lib.pats.some(function (pt) { return projectsFor(pt).indexOf(p) >= 0; }); });
  if (missing.length) el.appendChild(h("div", { "class": "row sp" }, [btn("Add my projects to the library", function () {
    missing.forEach(function (p) { lib.pats.push({ id: uid(), name: p.name.slice(0, 80), designer: "", weight: "", needle: "", yd: 0, where: "", fav: false, rating: 0 }); });
    saveLib(); paintYarn();
  })]));
}
function paintSkeinCalc(el) {
  if (!stash.items.length) return;
  var yd = input("number", "Yards the pattern takes"), sel = h("select", { "aria-label": "Yarn" }, stash.items.map(function (y) { return h("option", { value: y.id, text: y.name + (y.color ? " \u00b7 " + y.color : "") }); })),
    per = input("number", "Yards in one skein"), out = h("p", { "class": "instr", role: "status" });
  var fillPer = function () { var y = stash.items.filter(function (q) { return q.id === sel.value; })[0]; per.value = y && ydOf(y) ? ydOf(y) : ""; calc(); };
  var calc = function () {
    var y = stash.items.filter(function (q) { return q.id === sel.value; })[0], need = +yd.value, one = +per.value;
    if (!y || !(need > 0) || !(one > 0)) { out.textContent = "Type the yards the pattern takes and the yards in one skein."; return; }
    var sk = Math.ceil(need / one), free = freeSk(y);
    out.textContent = sk + (sk === 1 ? " skein" : " skeins") + " needed. " + (free >= sk ? "You have " + free + " free, enough." : "You have " + free + " free: " + (sk - free) + " more to buy.");
    if (!ydOf(y)) { lib.yd[y.id] = one; saveLib(); }
  };
  [yd, per].forEach(function (i) { i.addEventListener("input", calc); }); sel.addEventListener("change", fillPer);
  el.appendChild(h("div", { "class": "card" }, [h("h2", { text: "How many skeins?" }), yd, sel, per, out]));
  fillPer();
}
paintYarn = function () {
  var el = panes.yarn;
  if (!libLoaded) { loadLib().then(function () { if (tab === "yarn") paintYarn(); }); }
  if (stashTab === "yarn") {
    var pt = paintTools; paintTools = function () {};
    try { baseYarn8(); } finally { paintTools = pt; }
    var cards = Array.prototype.slice.call(el.querySelectorAll(":scope > .card.item")).slice(0, stash.items.length);
    cards.forEach(function (c, i) {
      var y = stash.items[i], box = c.querySelector(".pinfo"); if (!y || !box) return;
      var yin = h("input", { type: "number", "class": "ydin", placeholder: "Yards in one skein", "aria-label": "Yards in one skein", value: ydOf(y) || "" });
      yin.addEventListener("change", function () { lib.yd[y.id] = Math.max(0, +yin.value || 0); saveLib().then(function () { paintYarn(); }); });
      box.appendChild(yin);
      if (ydOf(y)) box.appendChild(h("span", { "class": "hint", text: "About " + freeSk(y) * ydOf(y) + " yd free" }));
    });
    paintSkeinCalc(el);
  } else {
    el.textContent = "";
    if (stashTab === "patterns") paintPatterns(el);
    else { el.appendChild(convCard()); paintTools(el); }
  }
  el.insertBefore(seg([["yarn", "Yarn"], ["patterns", "Patterns"], ["needles", "Needles"]], stashTab, function (v) { stashTab = v; paintYarn(); }), el.firstChild);
};

/* ---------- project board ---------- */
var boardOn = false;
try { boardOn = localStorage.getItem("pg_board") === "1"; } catch (e) {}
var boardEl = h("div", { "class": "board", hidden: "" });
var viewBar = h("div");
$("plist").parentNode.insertBefore(viewBar, $("plist"));
$("plist").parentNode.insertBefore(boardEl, $("plist").nextSibling);
function paintBoard() {
  viewBar.textContent = "";
  viewBar.appendChild(seg([["list", "Pictures"], ["board", "Board"]], boardOn ? "board" : "list", function (v) { boardOn = v === "board"; try { localStorage.setItem("pg_board", boardOn ? "1" : "0"); } catch (e) {} paintBoard(); }));
  $("plist").style.setProperty("display", boardOn ? "none" : "grid", "important");
  boardEl.hidden = !boardOn; boardEl.textContent = "";
  if (!boardOn) return;
  var live = projects.filter(function (p) { return !isArch(p); });
  STATUS.forEach(function (s) {
    var list = live.filter(function (p) { return statusOf(p) === s; });
    var col = h("div", { "class": "bcol" }, [h("h3", {}, [h("span", { text: s }), h("span", { text: String(list.length) })])]);
    list.forEach(function (p) {
      var pi = pInfo(p);
      var sel = h("select", { "aria-label": "Move " + p.name + " to" }, STATUS.map(function (q) { return h("option", { value: q, text: q === s ? "Move to\u2026" : q }); }));
      sel.value = s;
      sel.addEventListener("change", function () {
        if (sel.value === s) return;
        X(p).status = sel.value; dbPut(p).then(function () { flashSaved(true); paintBoard(); }, function () { flashSaved(false); });
      });
      col.appendChild(h("div", { "class": "bcard" }, [
        h("button", { type: "button", "class": "bn", text: p.name, on: { click: function () { openProject(p.id); } } }),
        h("div", { "class": "pb" }, [h("i", { style: "width:" + pi.pct + "%" })]),
        h("span", { "class": "hint", text: pi.pct + "%" + (X(p).rateProj ? " \u00b7 " + starText(X(p).rateProj) : "") }), sel]));
    });
    if (!list.length) col.appendChild(h("p", { "class": "hint", text: "Nothing here." }));
    boardEl.appendChild(col);
  });
}
var baseHome8 = renderHome;
renderHome = function () { baseHome8(); paintBoard(); };

/* ---------- ratings and the finished photo ---------- */
function finId(p) { return p.id + ":fin"; }
var finUrls = [], finBoxes = [];
function fillFin(box) {
  box.textContent = "";
  var p = cur; if (!p) return;
  var x = X(p);
  box.appendChild(h("h2", { text: "Rate it" }));
  box.appendChild(h("div", { "class": "item", style: "flex-direction:row;align-items:center;justify-content:space-between" }, [h("span", { text: "The pattern" }), stars(x.ratePat || 0, function (v) { x.ratePat = v; saveSoon(); refreshFin(); })]));
  box.appendChild(h("div", { "class": "item", style: "flex-direction:row;align-items:center;justify-content:space-between" }, [h("span", { text: "My finished project" }), stars(x.rateProj || 0, function (v) { x.rateProj = v; saveSoon(); refreshFin(); })]));
  box.appendChild(h("h2", { text: "Finished photo" }));
  var holder = h("div", {});
  box.appendChild(holder);
  if (x.finPic) fileGet(x.finPic).then(function (r) {
    if (!r || cur !== p) return;
    var u = URL.createObjectURL(r.blob); finUrls.push(u); holder.appendChild(h("img", { "class": "finpic", src: u, alt: "Finished " + p.name }));
  });
  var pick = h("input", { type: "file", accept: "image/*", on: { change: function () {
    var f = pick.files[0]; if (!f) return;
    shrinkTo(f, 1400).then(function (blob) {
      if (!blob) return;
      filePut({ id: finId(p), blob: blob }).then(function () { x.finPic = finId(p); saveSoon(); refreshFin(); flashSaved(true); }, function () { flashSaved(false); });
    });
  } } });
  var rowBtns = [h("label", { "class": "btn2 primary" }, [x.finPic ? "Replace photo" : "Add a finished photo", pick])];
  if (x.finPic) rowBtns.push(btn("Remove photo", function () { if (confirm("Remove the finished photo?")) { fileDelete(finId(p)); delete x.finPic; saveSoon(); refreshFin(); } }, "danger"));
  box.appendChild(h("div", { "class": "row sp" }, rowBtns));
}
function refreshFin() { finUrls.forEach(function (u) { URL.revokeObjectURL(u); }); finUrls = []; finBoxes.forEach(fillFin); finVisible(); }
var finCard = h("div", { "class": "card", hidden: "" });
archPrompt.parentNode.insertBefore(finCard, archPrompt.nextSibling);
finBoxes.push(finCard);
(function () {
  var grp = document.querySelectorAll("details.grp")[2];
  var det = h("details", {}, [h("summary", { text: "Rate it and finished photo" })]), body = h("div", { "class": "card" });
  det.appendChild(body); finBoxes.push(body);
  if (grp) grp.insertBefore(det, grp.children[1] || null);
})();
function finVisible() { finCard.hidden = !(cur && (isFinished(cur) || statusOf(cur) === "Done" || isArch(cur))); }
var baseRel8 = renderExtrasLive;
renderExtrasLive = function () { baseRel8(); if (cur) { if (cur._finFor !== cur.id) { cur._finFor = cur.id; refreshFin(); } finVisible(); } };
var baseOpen8 = openProject;
openProject = function (id) { baseOpen8(id); if (cur) { cur._finFor = cur.id; refreshFin(); } };

/* archive cards: finished photo and stars */
var basePaintArch8 = paintArchive;
paintArchive = function () {
  basePaintArch8();
  var list = projects.filter(isArch).sort(function (a, b) { return X(b).archived - X(a).archived; });
  var cards = panes.archive.querySelectorAll(".aitem");
  list.forEach(function (p, i) {
    var c = cards[i]; if (!c) return;
    var x = X(p), info = c.querySelector(".pinfo"), pic = c.querySelector(".apic");
    if ((x.ratePat || x.rateProj) && info) info.appendChild(h("span", { "class": "sub", text: [x.ratePat ? "Pattern " + starText(x.ratePat) : "", x.rateProj ? "Project " + starText(x.rateProj) : ""].filter(Boolean).join(" \u00b7 ") }));
    if (x.finPic && pic) fileGet(x.finPic).then(function (r) {
      if (!r) return; var u = URL.createObjectURL(r.blob); archUrls.push(u);
      pic.textContent = ""; pic.appendChild(h("img", { src: u, alt: "" }));
    });
  });
};

/* deleting a project removes its finished photo too */
var baseDel8 = dbDel;
dbDel = function (id) { return fileDelete(id + ":fin").catch(function () {}).then(function () { return baseDel8(id); }); };

/* backups keep ratings, the library and yarn yardages */
var baseParse8 = parseProject;
parseProject = function (o) {
  var p = baseParse8(o), s = o.x, x = X(p);
  if (s && typeof s === "object") {
    if (isInt(s.ratePat) && s.ratePat >= 1 && s.ratePat <= 5) x.ratePat = s.ratePat;
    if (isInt(s.rateProj) && s.rateProj >= 1 && s.rateProj <= 5) x.rateProj = s.rateProj;
  }
  return p;
};
$("bkAll").addEventListener("click", function () {
  loadLib().then(function () { setTimeout(function () {
    try { var o = JSON.parse($("bkText").value); o.library = { pats: lib.pats, yd: lib.yd }; $("bkText").value = JSON.stringify(o); } catch (e) {}
  }, 40); });
});
var baseImport8 = importText;
importText = function (text) {
  try {
    var o = JSON.parse(text);
    if (o && o.format === "knit-backup" && o.library && typeof o.library === "object") loadLib().then(function () {
      (Array.isArray(o.library.pats) ? o.library.pats : []).slice(0, 500).forEach(function (q) {
        if (q && q.id && !lib.pats.some(function (z) { return z.id === q.id; })) lib.pats.push({ id: String(q.id).slice(0, 40), name: String(q.name || "Pattern").slice(0, 80), designer: String(q.designer || "").slice(0, 80), weight: String(q.weight || "").slice(0, 40), needle: +q.needle > 0 ? +q.needle : "", yd: Math.max(0, q.yd | 0), where: String(q.where || "").slice(0, 80), fav: !!q.fav, rating: Math.min(5, Math.max(0, q.rating | 0)) });
      });
      Object.keys(o.library.yd || {}).forEach(function (k) { var v = +o.library.yd[k]; if (v > 0 && v < 5000 && !lib.yd[k]) lib.yd[k] = v; });
      return saveLib().then(function () { if (tab === "yarn") paintYarn(); });
    });
  } catch (e) {}
  baseImport8(text);
};
loadLib();

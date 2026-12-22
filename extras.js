"use strict";
/* Extra features. Everything is saved on this phone, next to the existing projects. */
var NAME = "Mari";
var MASCOT = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M70 80q20 12 24-4" fill="none" stroke="#6182e4" stroke-width="4" stroke-linecap="round"/><circle cx="48" cy="56" r="36" fill="#eb88b1"/><g fill="none" stroke="#6182e4" stroke-width="2.5" stroke-linecap="round"><path d="M18 40q28-18 58 0M15 52q10-9 20-11M64 82q14-9 18-24M22 77q22 18 40 8"/></g><path d="M48 21C34 4 22 16 30 24q8 5 18-3q10 8 18 3c8-8-4-20-18-3z" fill="#e6c433"/><circle cx="48" cy="21" r="5" fill="#482521"/><g fill="none" stroke="#482521" stroke-width="3" stroke-linecap="round"><path d="M31 56q5-6 10 0M55 56q5-6 10 0M42 66q6 6 12 0"/></g><g fill="#6182e4" opacity=".55"><circle cx="29" cy="66" r="5"/><circle cx="67" cy="66" r="5"/></g></svg>';
var STATUS = ["Not started", "In progress", "On hold", "Done", "Frogged"];
var YARN = ["#eb88b1", "#6182e4", "#482521", "#482521", "#e6c433", "#fffafc"];

function h(tag, attrs, kids) {
  var e = document.createElement(tag);
  Object.keys(attrs || {}).forEach(function (k) {
    if (k === "on") Object.keys(attrs.on).forEach(function (ev) { e.addEventListener(ev, attrs.on[ev]); });
    else if (k === "text") e.textContent = attrs.text;
    else e.setAttribute(k, attrs[k]);
  });
  [].concat(kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
  return e;
}
function btn(label, fn, cls) { return h("button", { type: "button", "class": "btn2" + (cls ? " " + cls : ""), text: label, on: { click: fn } }); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function dayKey(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
function daysAgo(n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return dayKey(d); }
function dur(ms) { var m = Math.round(ms / 60000); return m < 60 ? m + "m" : Math.floor(m / 60) + "h " + (m % 60) + "m"; }
function X(p) {
  var x = p.x || (p.x = {});
  x.counters = x.counters || []; x.notes = x.notes || {}; x.photos = x.photos || []; x.ms = x.ms || 0;
  return x;
}
/* A status you picked yourself (stSet) always wins. Otherwise a project with every row worked is Done, even if an older version saved it as In progress. */
function statusOf(p) {
  var x = X(p), fin = p.progress.idx >= p.data.sections.reduce(function (a, s) { return a + s.rows.length; }, 0);
  if (fin && !x.stSet && (x.status === "In progress" || x.status === "Not started")) return "Done";
  return x.status || (fin ? "Done" : p.progress.idx ? "In progress" : "Not started");
}

/* ---------- activity log and yarn stash ---------- */
var activity = { id: "__activity", days: {}, last: 0 }, stash = { id: "__stash", items: [] };
var extrasReady = null;
function loadExtras() {
  if (!extrasReady) {
    var failed = false;
    extrasReady = Promise.all([
      fileGet("__activity").then(function (r) { if (r) activity = r; }, function () { failed = true; }),
      fileGet("__stash").then(function (r) { if (r) stash = r; }, function () { failed = true; })
    ]).then(function () { if (failed) extrasReady = null; });
  }
  return extrasReady;
}
/* Time counts the gaps between your taps, up to 5 minutes each. A gap over 15 minutes starts a new session. */
function track(rows) {
  if (cur) cur.updated = Date.now();
  var now = Date.now(), k = dayKey(new Date()), d = activity.days[k] || (activity.days[k] = { ms: 0, rows: 0, sessions: 0 });
  var gap = now - (activity.last || 0);
  if (gap > 15 * 60000) d.sessions++;
  else if (!(cur && X(cur).timerStart)) { var add = Math.min(gap, 5 * 60000); d.ms += add; if (cur) X(cur).ms += add; }
  d.rows = Math.max(0, d.rows + rows); activity.last = now;
  loadExtras().then(function () { return filePut(activity); }).catch(function () { flashSaved(false); });
  if (cur) saveSoon();
}
function totals(n) {
  var t = { ms: 0, rows: 0, sessions: 0, list: [] };
  for (var i = n - 1; i >= 0; i--) { var d = activity.days[daysAgo(i)] || { ms: 0, rows: 0, sessions: 0 }; t.ms += d.ms; t.rows += d.rows; t.sessions += d.sessions; t.list.push(d); }
  return t;
}
function streak() {
  var n = 0, i = activity.days[daysAgo(0)] ? 0 : 1;
  while (activity.days[daysAgo(i)]) { n++; i++; }
  return n;
}
["done", "back", "stPlus", "stMinus"].forEach(function (id) {
  $(id).addEventListener("click", function () { if (cur) { if (!X(cur).status && id === "done") X(cur).status = cur.progress.idx >= cur.rows.length ? "Done" : "In progress"; track(id === "done" ? 1 : id === "back" ? -1 : 0); renderExtrasLive(); } });
});

/* ---------- home screen ---------- */
var tab = "projects", recapDays = 7, thumbs = [];
var home = $("home");
var hero = h("div", { "class": "hero" });
hero.innerHTML = MASCOT;
hero.appendChild(h("div", {}, [h("h1", { text: "Hi " + NAME }), h("p", { text: "What are we knitting today?" })]));
home.replaceChild(hero, home.querySelector(".top"));
var tiles = h("div", { "class": "tiles" }), tabs = h("div", { "class": "tabs", role: "tablist" });
var panes = { projects: h("div", { "class": "pane" }), yarn: h("div", { "class": "pane" }), recaps: h("div", { "class": "pane" }), calc: h("div", { "class": "pane" }) };
Array.prototype.slice.call(home.children, 1).forEach(function (c) { panes.projects.appendChild(c); });
[["projects", "Projects"], ["yarn", "Yarn"], ["recaps", "Recaps"], ["calc", "Calculator"]].forEach(function (t) {
  tabs.appendChild(h("button", { type: "button", role: "tab", "data-t": t[0], text: t[1], on: { click: function () { tab = t[0]; paintHome(); } } }));
});
[tiles, tabs, panes.projects, panes.yarn, panes.recaps, panes.calc].forEach(function (e) { home.appendChild(e); });

function paintHome() {
  tiles.textContent = "";
  var w = totals(7), s = streak();
  [[s + (s === 1 ? " day" : " days"), "streak"], [dur(w.ms), "last 7 days"], [w.rows + " rows", "last 7 days"]].forEach(function (t) {
    tiles.appendChild(h("div", { "class": "tile" }, [h("b", { text: t[0] }), h("span", { text: t[1] })]));
  });
  Object.keys(panes).forEach(function (k) { panes[k].hidden = k !== tab; });
  Array.prototype.forEach.call(tabs.children, function (b) { b.setAttribute("aria-selected", b.getAttribute("data-t") === tab); });
  if (tab === "yarn") paintYarn();
  if (tab === "recaps") paintRecaps();
}
var baseHome = renderHome, cont = h("div");
panes.projects.insertBefore(cont, $("plist"));
function ago(t) {
  if (!t) return "New";
  var m = Math.round((Date.now() - (t || 0)) / 60000);
  if (m < 2) return "just now"; if (m < 60) return m + " minutes ago";
  var hr = Math.round(m / 60); if (hr < 24) return hr + (hr === 1 ? " hour ago" : " hours ago");
  var d = Math.round(hr / 24); return d < 14 ? d + (d === 1 ? " day ago" : " days ago") : Math.round(d / 7) + " weeks ago";
}
function ringEl(pct) { var r = h("span", { "class": "ring", text: pct + "%" }); r.style.setProperty("--p", pct); return r; }
function pInfo(p) {
  var total = p.data.sections.reduce(function (a, s) { return a + s.rows.length; }, 0), idx = p.progress.idx;
  if (!p.rows) expand(p);
  var r = p.rows[Math.min(idx, total - 1)], done = idx >= total;
  return { total: total, pct: Math.round(idx / total * 100), where: done ? "All rows worked" : "Row " + (idx + 1) + " of " + total + " · " + p.data.sections[r.si].name };
}
renderHome = function () {
  baseHome();
  thumbs.forEach(function (u) { URL.revokeObjectURL(u); }); thumbs = [];
  var order = projects.slice();
  Array.prototype.forEach.call($("plist").children, function (li, i) {
    var p = order[i], b = li.firstChild, x = X(p), pi = pInfo(p), st = statusOf(p);
    var pic = h("span", { "class": "pic" }), badge = h("span", { "class": "badge", text: st });
    pic.innerHTML = progressSvg(p); pic.appendChild(badge); pic.appendChild(ringEl(pi.pct));
    var sub = [ago(p.updated)]; if (x.due && st !== "Done") sub.push(dueText(x.due));
    b.textContent = ""; b.className = "pcard";
    b.appendChild(pic); b.appendChild(h("span", { "class": "nm", text: p.name }));
    b.appendChild(h("span", { "class": "sub", text: pi.where })); b.appendChild(h("span", { "class": "sub", text: sub.join(" · ") }));
    if (x.photos.length) fileGet(x.photos[x.photos.length - 1]).then(function (r) {
      if (!r) return; var u = URL.createObjectURL(r.blob); thumbs.push(u);
      pic.insertBefore(h("img", { src: u, alt: "" }), pic.firstChild); var sv = pic.querySelector("svg"); if (sv) sv.remove();
    });
  });
  cont.textContent = "";
  var open1 = projects.filter(function (p) { return !(p.x && p.x.archived) && statusOf(p) !== "Done" && statusOf(p) !== "Frogged"; });
  var cur1 = open1.filter(function (p) { return statusOf(p) !== "On hold"; })[0] || open1[0];
  if (cur1) {
    var pi = pInfo(cur1);
    cont.appendChild(h("div", { "class": "card cont" }, [
      h("div", { "class": "item" }, [ringEl(pi.pct), h("span", { "class": "pinfo" }, [h("b", { text: cur1.name }), h("span", { "class": "sub", text: statusOf(cur1) + " · " + ago(cur1.updated) })])]),
      h("button", { type: "button", "class": "bigbtn", on: { click: function () { openProject(cur1.id); } } }, [h("b", { text: "Continue knitting" }), h("span", { text: pi.where })])]));
  }
  loadExtras().then(paintHome);
};
function dueText(due) {
  var n = Math.round((new Date(due + "T12:00") - new Date(daysAgo(0) + "T12:00")) / 86400000);
  return n > 1 ? n + " days left" : n === 1 ? "due tomorrow" : n === 0 ? "due today" : (-n) + " days past";
}

/* ---------- yarn stash ---------- */
function allocOf(id) { var n = 0; projects.forEach(function (p) { ((p.x && p.x.yarn) || []).forEach(function (a) { if (a.id === id) n += a.n; }); }); return n; }
function saveStash() { filePut(stash).then(function () { flashSaved(true); }, function () { flashSaved(false); }); paintYarn(); }
function field(label, input) { return h("div", { "class": "goto" }, [h("label", {}, [label + " "]), input]); }
function input(type, ph, label) { return h("input", { type: type, placeholder: ph || "", "aria-label": label || ph || type, maxlength: "80" }); }
function paintYarn() {
  var el = panes.yarn; el.textContent = "";
  var total = stash.items.reduce(function (a, y) { return a + y.n; }, 0);
  el.appendChild(h("p", { "class": "hint", text: total + (total === 1 ? " skein" : " skeins") + " in your stash" }));
  stash.items.forEach(function (y) {
    var dot = h("span", { "class": "dot" }); dot.style.background = y.hex;
    el.appendChild(h("div", { "class": "card item", style: "flex-direction:row" }, [dot,
      h("span", { "class": "pinfo" }, [h("b", { text: y.name }), h("span", { "class": "hint", text: [y.color, y.weight, y.n + (y.n === 1 ? " skein" : " skeins")].concat(allocOf(y.id) ? [allocOf(y.id) + " in projects, " + Math.max(0, y.n - allocOf(y.id)) + " free"] : []).filter(Boolean).join(" · ") })]),
      btn("−", function () { y.n = Math.max(0, y.n - 1); saveStash(); }),
      btn("+", function () { y.n++; saveStash(); }),
      btn("×", function () { if (confirm("Remove " + y.name + "?")) { stash.items.splice(stash.items.indexOf(y), 1); saveStash(); } }, "danger")]));
  });
  var name = input("text", "Brand and yarn"), color = input("text", "Color name"), weight = input("text", "Weight (DK, worsted)"), n = input("number", "Skeins"), hex = h("input", { type: "color", value: "#eb88b1", "aria-label": "Swatch color" });
  el.appendChild(h("div", { "class": "card" }, [h("h2", { text: "Add yarn" }), name, color, weight, h("div", { "class": "row" }, [n, hex]),
    btn("Add to stash", function () {
      if (!name.value.trim()) { name.focus(); return; }
      stash.items.push({ id: uid(), name: name.value.trim(), color: color.value.trim(), weight: weight.value.trim(), n: Math.max(0, parseInt(n.value, 10) || 1), hex: hex.value }); saveStash();
    }, "primary")]));
  if (typeof paintTools === "function") paintTools(el);
}

/* ---------- recaps ---------- */
function paintRecaps() {
  var el = panes.recaps; el.textContent = "";
  var t = totals(recapDays), max = Math.max.apply(null, t.list.map(function (d) { return d.ms; }).concat(1));
  el.appendChild(h("div", { "class": "row" }, [[7, "Week"], [30, "Month"], [365, "Year"]].map(function (r) {
    var b = btn(r[1], function () { recapDays = r[0]; paintRecaps(); }); b.setAttribute("aria-pressed", recapDays === r[0]); return b;
  })));
  var bars = h("div", { "class": "bars", "aria-label": "Time knitted per day" });
  var list = t.list;
  if (recapDays === 365) { list = []; for (var i = 0; i < 365; i += 7) list.push({ ms: t.list.slice(i, i + 7).reduce(function (a, d) { return a + d.ms; }, 0) }); max = Math.max.apply(null, list.map(function (d) { return d.ms; }).concat(1)); }
  list.forEach(function (d) { var b = h("i"); b.style.height = Math.round(d.ms / max * 100) + "%"; bars.appendChild(b); });
  var knit = t.list.filter(function (d) { return d.ms || d.rows || d.sessions; }).length;
  el.appendChild(h("div", { "class": "card" }, [h("h2", { text: "Last " + recapDays + " days" }),
    h("div", { "class": "tiles" }, [[dur(t.ms), "knitting"], [String(t.rows), "rows"], [String(knit), knit === 1 ? "day knitted" : "days knitted"]].map(function (a) { return h("div", { "class": "tile" }, [h("b", { text: a[0] }), h("span", { text: a[1] })]); })),
    bars, h("p", { "class": "hint", text: t.sessions + (t.sessions === 1 ? " session · " : " sessions · ") + streak() + " day streak. Tracking starts with this update." })]));
  if (typeof paintRecapExtras === "function") paintRecapExtras(el);
}

/* ---------- increase / decrease calculator ---------- */
function spread(sts, change, inc) {
  if (!(sts > 0) || !(change > 0)) return "Type both numbers.";
  if (!inc && change * 2 > sts) return "That is too many decreases for one row.";
  if (inc && change > sts) return "That is too many increases for one row.";
  var base = Math.floor(sts / change), extra = sts % change, parts = [];
  var seg = function (len) { var k = inc ? len : len - 2; return (k ? "k" + k + ", " : "") + (inc ? "m1" : "k2tog"); };
  if (extra) parts.push("[" + seg(base + 1) + "] " + extra + " times");
  if (change - extra) parts.push("[" + seg(base) + "] " + (change - extra) + " times");
  return parts.join(", then ") + ". You end with " + (inc ? sts + change : sts - change) + " sts.";
}
(function () {
  var s = input("number", "Stitches now"), c = input("number", "How many to add or remove"), out = h("p", { "class": "instr", role: "status" });
  var go = function (inc) { out.textContent = spread(parseInt(s.value, 10), parseInt(c.value, 10), inc); };
  s.style.width = c.style.width = "100%";
  panes.calc.appendChild(h("div", { "class": "card" }, [h("h2", { text: "Space them evenly" }), s, c,
    h("div", { "class": "row" }, [btn("Increase", function () { go(true); }, "primary"), btn("Decrease", function () { go(false); }, "primary")]), out]));
})();


/* ---------- picture of the thing you are knitting, colored in as you go ---------- */
var SHAPES = {
  slipper: { name: "Slipper", w: 360, h: 150, d: "M20 42C20 28 40 28 62 32C88 37 112 36 130 28C140 22 148 14 158 18C222 24 300 40 334 82C348 100 344 120 322 122L30 126C20 126 18 118 18 108Z", rim: "M20 42C20 28 40 28 62 32C88 37 112 36 130 28" },
  scarf: { name: "Scarf", w: 360, h: 150, d: "M16 52Q16 36 34 36L326 40Q344 40 344 58L344 94Q344 112 326 112L34 116Q16 116 16 100Z" },
  hood: { name: "Hood", w: 360, h: 150, d: "M180 14C110 14 54 60 50 124L50 136L310 136L310 124C306 60 250 14 180 14Z" },
  generic: { name: "Rectangle", w: 360, h: 150, d: "M16 30Q16 18 30 18L330 18Q344 18 344 30L344 120Q344 132 330 132L30 132Q16 132 16 120Z" }
};
function shapeOf(p) {
  var s = X(p).shape; if (SHAPES[s]) return s;
  var n = p.name || ""; return /slipper|sock|shoe/i.test(n) ? "slipper" : /hood/i.test(n) ? "hood" : /scarf/i.test(n) ? "scarf" : "generic";
}
function bandsOf(p) {
  if (!p.rows) expand(p);
  var total = p.rows.length, secs = p.data.sections, list = [], i;
  if (secs.length >= 3 && secs.length <= 16) secs.forEach(function (sc, k) { list.push([p.starts[k], p.starts[k] + sc.rows.length]); });
  else { var n = Math.min(12, total); for (i = 0; i < n; i++) list.push([Math.round(i * total / n), Math.round((i + 1) * total / n)]); }
  return list;
}
var SLIP = ["#2c4670", "#a9cde4", "#d6246e"], DEF = ["#741b38", "#6182e4"];
function stripesOf(p) { var c = X(p).stripes; return Array.isArray(c) && c.length ? c : shapeOf(p) === "slipper" ? SLIP : DEF; }
function progressSvg(p) {
  var sh = SHAPES[shapeOf(p)], idx = p.progress.idx, bands = bandsOf(p), n = bands.length, bw = (sh.w - 32) / n, uid2 = "c" + Math.random().toString(36).slice(2, 6), out = "", i, cols = stripesOf(p);
  for (i = 0; i < n; i++) {
    var x0 = 16 + i * bw, x1 = x0 + bw + 0.6, st = bands[i], fill = idx >= st[1] ? cols[i % Math.min(2, cols.length)] : idx >= st[0] ? "#e6c433" : "#fffafc";
    out += '<path d="M' + x0 + ' 0Q' + (x0 + 7) + ' ' + sh.h / 2 + ' ' + x0 + ' ' + sh.h + 'L' + x1 + ' ' + sh.h + 'Q' + (x1 + 7) + ' ' + sh.h / 2 + ' ' + x1 + ' 0Z" fill="' + fill + '" stroke="#482521" stroke-opacity=".35" stroke-width="1.5"/>';
  }
  return '<svg class="prog" viewBox="0 0 ' + sh.w + ' ' + sh.h + '" role="img" aria-label="Progress picture: ' + Math.round(idx / p.rows.length * 100) + ' percent colored in"><defs><clipPath id="' + uid2 + '"><path d="' + sh.d + '"/></clipPath></defs><g clip-path="url(#' + uid2 + ')">' + out + '</g><path d="' + sh.d + '" fill="none" stroke="#482521" stroke-width="5" stroke-linejoin="round"/>' + (sh.rim && cols.length > 2 && idx >= p.rows.length ? '<path d="' + sh.rim + '" fill="none" stroke="' + cols[2] + '" stroke-width="9" stroke-linecap="round"/>' : '') + '</svg>';
}
var progPic = h("div", { "class": "progpic" });

/* ---------- project screen ---------- */
var proj = $("proj"), jump = $("jump");
var reminder = h("p", { "class": "reminder", hidden: "" });
$("instr").parentNode.insertBefore(reminder, $("note"));
function section(title) { var body = h("div"), d = h("details", {}, [h("summary", { text: title }), body]); proj.insertBefore(d, jump); return body; }
var noteBox = section("Row notes and reminders");
var counterBox = section("Extra counters");
var photoBox = section("Project photos");
var planBox = section("Status and finish-by date");
var openBox = h("div", { "class": "row" }, [btn("Pattern + counter", openPattern, "primary"), btn("Color chart", openChart)]);
proj.insertBefore(openBox, proj.querySelector(".card"));
proj.insertBefore(progPic, openBox);
progPic.addEventListener("click", function () { var m = $("moreAll"); if (m) { m.open = true; } });
var photoUrls = [];
noteBox.parentNode.addEventListener("toggle", function () { if (cur && noteBox.parentNode.open) paintNotes(); });

function renderExtrasLive() {
  if (!cur) return;
  progPic.innerHTML = progressSvg(cur) + '<p class="hint">Olive = what you are knitting now. Colors = done. White = still to come.</p>';
  var x = X(cur), n = cur.progress.idx + 1, t = x.notes[n];
  reminder.hidden = !t; reminder.textContent = t ? "Reminder: " + t : "";
  paintFloat();
}
function paintNotes() {
  var x = X(cur); noteBox.textContent = "";
  var row = input("number", "Row"), text = h("textarea", { rows: "2", maxlength: "300", "aria-label": "Note", placeholder: "Try it on here" });
  row.value = Math.min(cur.progress.idx + 1, cur.rows.length);
  noteBox.appendChild(field("Row", row)); noteBox.appendChild(text);
  noteBox.appendChild(h("div", { "class": "row sp" }, [btn("Save note", function () {
    var n = parseInt(row.value, 10); if (!(n >= 1 && n <= cur.rows.length)) return;
    if (text.value.trim()) x.notes[n] = text.value.trim(); else delete x.notes[n];
    saveSoon(); paintNotes(); renderExtrasLive();
  }, "primary")]));
  Object.keys(x.notes).map(Number).sort(function (a, b) { return a - b; }).forEach(function (n) {
    noteBox.appendChild(h("div", { "class": "item sp" }, [h("span", { "class": "pinfo", text: "Row " + n + ": " + x.notes[n] }), btn("×", function () { delete x.notes[n]; saveSoon(); paintNotes(); renderExtrasLive(); }, "danger")]));
  });
}
function paintCounters() {
  var x = X(cur), grid = h("div", { "class": "counters" }); counterBox.textContent = "";
  var change = function (c, v) { c.v = Math.max(0, v); track(0); paintCounters(); };
  x.counters.forEach(function (c) {
    var nm = h("input", { type: "text", value: c.name, maxlength: "30", "aria-label": "Counter name", on: { change: function () { c.name = nm.value; saveSoon(); } } });
    grid.appendChild(h("div", { "class": "counter" }, [nm, h("b", { text: String(c.v) }),
      h("div", { "class": "row", style: "justify-content:center" }, [btn("−", function () { change(c, c.v - 1); }), btn("+", function () { change(c, c.v + 1); }, "primary")]),
      h("div", { "class": "row", style: "justify-content:center;margin-top:8px" }, [btn("Reset", function () { change(c, 0); }), btn("×", function () { if (confirm("Remove this counter?")) { x.counters.splice(x.counters.indexOf(c), 1); saveSoon(); paintCounters(); } }, "danger")])]));
  });
  counterBox.appendChild(grid);
  counterBox.appendChild(h("div", { "class": "row sp" }, [btn("Add a counter", function () { x.counters.push({ name: "Counter " + (x.counters.length + 1), v: 0 }); saveSoon(); paintCounters(); }, "primary")]));
}
function shrink(file) {
  return new Promise(function (res) {
    var u = URL.createObjectURL(file), im = new Image();
    im.onload = function () {
      var k = Math.min(1, 1400 / Math.max(im.width, im.height)), c = h("canvas"); c.width = im.width * k; c.height = im.height * k;
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      c.toBlob(function (b) { res(b || file); }, "image/jpeg", 0.85);
    };
    im.onerror = function () { URL.revokeObjectURL(u); res(null); };
    im.src = u;
  });
}
function paintPhotos() {
  var p = cur, x = X(p), grid = h("div", { "class": "photos" }); photoBox.textContent = "";
  photoUrls.forEach(function (u) { URL.revokeObjectURL(u); }); photoUrls = [];
  x.photos.forEach(function (id) {
    var fig = h("figure"); grid.appendChild(fig);
    fileGet(id).then(function (r) {
      if (!r) return; var u = URL.createObjectURL(r.blob); photoUrls.push(u);
      fig.appendChild(h("img", { src: u, alt: "Progress photo" }));
      fig.appendChild(h("button", { type: "button", "aria-label": "Delete photo", text: "×", on: { click: function () {
        if (!confirm("Delete this photo?")) return;
        x.photos.splice(x.photos.indexOf(id), 1); fileDelete(id); saveSoon(); paintPhotos();
      } } }));
    });
  });
  var pick = h("input", { type: "file", accept: "image/*", on: { change: function () {
    var f = pick.files[0]; if (!f) return;
    shrink(f).then(function (blob) {
      if (!blob) return; var id = p.id + ":photo:" + uid();
      filePut({ id: id, blob: blob }).then(function () { X(p).photos.push(id); return dbPut(p); }).then(function () { if (cur === p) paintPhotos(); flashSaved(true); }, function () { flashSaved(false); });
    });
  } } });
  photoBox.appendChild(grid);
  photoBox.appendChild(h("div", { "class": "row sp" }, [h("label", { "class": "btn2 primary" }, ["Add a photo", pick])]));
  photoBox.appendChild(h("p", { "class": "hint", text: "Photos stay on this phone. A full backup includes them." }));
}
function paintPlan() {
  var p = cur, x = X(p); planBox.textContent = "";
  var sel = h("select", { "aria-label": "Status", on: { change: function () { x.status = sel.value; x.stSet = 1; saveSoon(); } } }, STATUS.map(function (s) { return h("option", { value: s, text: s }); }));
  sel.value = statusOf(p);
  var left = h("span", { "class": "hint", text: x.due ? dueText(x.due) : "" });
  var due = h("input", { type: "date", "aria-label": "Finish by", on: { change: function () { x.due = due.value || undefined; left.textContent = x.due ? dueText(x.due) : ""; saveSoon(); } } });
  due.value = x.due || "";
  var shp = h("select", { "aria-label": "Picture", on: { change: function () { x.shape = shp.value; saveSoon(); renderExtrasLive(); } } }, Object.keys(SHAPES).map(function (k) { return h("option", { value: k, text: SHAPES[k].name }); }));
  shp.value = shapeOf(p);
  var cw = h("div", { "class": "swatches" }), cl = stripesOf(p).slice();
  (shapeOf(p) === "slipper" ? [["A", "stripes + sole"], ["B", "other stripe"], ["C", "edge"]] : [["A", "stripe 1"], ["B", "stripe 2"]]).forEach(function (lt, k) {
    var ltr = lt[0];
    var ci = h("input", { type: "color", "aria-label": "Stripe " + ltr, value: cl[k % cl.length], on: { input: function () { cl[k] = ci.value; x.stripes = cl.slice(0, 3); saveSoon(); renderExtrasLive(); } } });
    ci.style.cssText = "width:44px;height:44px;padding:0;border:2px solid var(--line);border-radius:50%;background:none";
    cw.appendChild(h("span", { "class": "hint" }, [ltr + " " + lt[1] + " ", ci]));
  });
  planBox.appendChild(field("Status", sel)); planBox.appendChild(field("Progress picture", shp)); planBox.appendChild(h("p", { "class": "hint", text: "Colors:" })); planBox.appendChild(cw); planBox.appendChild(field("Finish by", due)); planBox.appendChild(left);
  planBox.appendChild(h("p", { "class": "hint", text: "Time on this project: " + dur(x.ms) }));
}

/* ---------- full-screen sheets ---------- */
var sheet = null, floatEl = null, pdfTask = null;
function closeSheet() { if (sheet) sheet.remove(); sheet = floatEl = null; if (pdfTask) { pdfTask.destroy(); pdfTask = null; } document.body.style.overflow = ""; }
function openSheet(title) {
  closeSheet();
  var scroll = h("div", { "class": "scroll" });
  sheet = h("div", { "class": "sheet", role: "dialog", "aria-label": title }, [h("div", { "class": "head" }, [h("b", { text: title }), btn("Close", closeSheet)]), scroll]);
  document.body.appendChild(sheet); document.body.style.overflow = "hidden";
  return scroll;
}
function paintFloat() {
  if (!floatEl || !cur) return;
  var i = cur.progress.idx, r = cur.rows[i];
  floatEl.textContent = "";
  floatEl.appendChild(h("p", {}, [h("b", { text: r ? "Row " + (i + 1) + " · " + r.side + " " : "All rows worked " }), r ? r.t : "", X(cur).notes[i + 1] ? " (Reminder: " + X(cur).notes[i + 1] + ")" : ""]));
  floatEl.appendChild(h("div", { "class": "row" }, [btn("Back", function () { $("back").click(); }), btn("Row done", function () { $("done").click(); }, "primary")]));
}
function openPattern() {
  var id = cur.id;
  fileGet(id).then(function (rec) {
    if (!cur || cur.id !== id) return;
    var box = openSheet("Pattern");
    floatEl = h("div", { "class": "float" }); sheet.appendChild(floatEl); paintFloat();
    if (!rec || !rec.blob) { box.appendChild(h("p", { "class": "hint", text: "No pattern attached yet. Close this, open “Pattern file” and attach the PDF or a photo." })); return; }
    if (!/pdf/i.test(rec.type + rec.name)) { var u = URL.createObjectURL(rec.blob); box.appendChild(h("img", { src: u, alt: "Pattern", on: { load: function () { URL.revokeObjectURL(u); } } })); return; }
    var fail = function () { box.appendChild(h("p", { "class": "banner", text: "Could not show this PDF. Use “Open pattern” under Pattern file." })); };
    loadScript("pdf.min.js").then(function () {
      pdfjsLib.GlobalWorkerOptions.workerSrc = "pdf.worker.min.js";
      return rec.blob.arrayBuffer();
    }).then(function (buf) {
      var task = pdfTask = pdfjsLib.getDocument({ data: buf, isEvalSupported: false });
      return task.promise;
    }).then(function (doc) {
      var chain = Promise.resolve();
      for (var n = 1; n <= Math.min(doc.numPages, 30); n++) (function (n) {
        chain = chain.then(function () { return doc.getPage(n); }).then(function (page) {
          var vp = page.getViewport({ scale: 1 }), v = page.getViewport({ scale: 1200 / vp.width }), c = h("canvas");
          c.width = v.width; c.height = v.height; box.appendChild(c);
          return page.render({ canvasContext: c.getContext("2d"), viewport: v }).promise;
        });
      })(n);
      return chain;
    }).catch(function () { if (sheet && sheet.contains(box)) fail(); });
  });
}
var scripts = {};
function loadScript(src) {
  return scripts[src] || (scripts[src] = new Promise(function (res, rej) { document.head.appendChild(h("script", { src: src, on: { load: res, error: function () { delete scripts[src]; rej(); } } })); }));
}

/* ---------- color chart ---------- */
var paint = 1;
function openChart() {
  var p = cur, x = X(p), box = openSheet("Color chart"), c = x.chart;
  if (!c) {
    var w = input("number", "Stitches wide (up to 60)"), ht = input("number", "Rows tall (up to 80)");
    w.style.width = ht.style.width = "100%";
    box.appendChild(h("div", { "class": "card" }, [w, ht, btn("Make the chart", function () {
      var a = parseInt(w.value, 10), b = parseInt(ht.value, 10); if (!(a >= 1 && a <= 60 && b >= 1 && b <= 80)) return;
      x.chart = { w: a, h: b, cells: new Array(a * b + 1).join("0"), row: 1, edit: true, colors: YARN.slice(0, 5) }; x.chart.colors.unshift("#fffafc"); saveSoon(); openChart();
    }, "primary")]));
    return;
  }
  var colors = c.colors, grid = h("div", { "class": "grid" });
  grid.style.gridTemplateColumns = "24px repeat(" + c.w + ", 22px)";
  var status = h("b");
  function draw() {
    grid.textContent = "";
    status.textContent = c.edit ? "Tap squares to color them" : c.sbs ? "Row " + c.row + " of " + c.h + " · stitch " + Math.min(c.w, (c.k || 0) + 1) + " of " + c.w : "Chart row " + c.row + " of " + c.h;
    for (var r = c.h; r >= 1; r--) {
      grid.appendChild(h("span", { "class": "n", text: String(r) }));
      for (var col = c.w; col >= 1; col--) (function (r, col) {
        var i = (r - 1) * c.w + col - 1;
        var cell = h("button", { type: "button", "aria-label": "Row " + r + " stitch " + col, on: { click: function () {
          if (!c.edit) return;
          c.cells = c.cells.slice(0, i) + paint + c.cells.slice(i + 1); cell.style.background = colors[paint]; saveSoon();
        } } });
        cell.style.background = colors[+c.cells[i]]; if (!c.edit && r === c.row) { cell.className = "cur"; if (c.sbs) { var si = sIdx(c, col, r); if (si <= (c.k || 0)) cell.style.opacity = ".4"; else if (si === (c.k || 0) + 1) cell.className = "cur cur2"; } }
        grid.appendChild(cell);
      })(r, col);
    }
  }
  var sw = h("div", { "class": "swatches" });
  function swatches() {
    sw.textContent = ""; sw.hidden = !c.edit;
    colors.forEach(function (hex, i) { var b = h("button", { type: "button", "aria-label": "Color " + (i + 1), "aria-pressed": String(paint === i), on: { click: function () { paint = i; swatches(); } } }); b.style.background = hex; sw.appendChild(b); });
  }
  function sIdx(c, col, r) { return c.flat === false || r % 2 === 1 ? col : c.w - col + 1; }
  var stitch = function (d) {
    c.k = c.k || 0;
    if (d > 0) { c.k++; if (c.k >= c.w) { c.k = 0; if (c.row < c.h) c.row++; } }
    else if (c.k > 0) c.k--; else if (c.row > 1) { c.row--; c.k = c.w - 1; }
    track(0); saveSoon(); draw(); var e = grid.querySelector(".cur2") || grid.querySelector(".cur"); if (e) e.scrollIntoView({ block: "center", inline: "center" });
  };
  var move = function (d) { c.row = Math.max(1, Math.min(c.h, c.row + d)); track(0); draw(); var e = grid.querySelector(".cur"); if (e) e.scrollIntoView({ block: "center", inline: "nearest" }); };
  var nav = h("div", { "class": "row" });
  function controls() {
    nav.textContent = "";
    if (!c.edit && c.sbs) { nav.appendChild(btn("Back", function () { stitch(-1); })); nav.appendChild(btn("Stitch done", function () { stitch(1); }, "primary")); }
    else if (!c.edit) { c.k = 0; nav.appendChild(btn("Back", function () { move(-1); })); nav.appendChild(btn("Chart row done", function () { move(1); }, "primary")); }
    if (!c.edit) { var sb = btn("Stitch by stitch", function () { c.sbs = !c.sbs; c.k = 0; saveSoon(); controls(); draw(); }); sb.setAttribute("aria-pressed", String(!!c.sbs)); nav.appendChild(sb); }
    if (!c.edit && c.sbs) { var fl = btn("Back and forth", function () { c.flat = c.flat === false; c.k = 0; saveSoon(); controls(); draw(); }); fl.setAttribute("aria-pressed", String(c.flat !== false)); nav.appendChild(fl); }
    nav.appendChild(btn(c.edit ? "Start knitting it" : "Edit colors", function () { c.edit = !c.edit; saveSoon(); controls(); swatches(); draw(); }));
    if (c.edit) nav.appendChild(btn("Delete chart", function () { if (confirm("Delete this chart?")) { delete x.chart; saveSoon(); closeSheet(); } }, "danger"));
  }
  box.appendChild(grid);
  sheet.appendChild(h("div", { "class": "float" }, [status, sw, nav]));
  controls(); swatches(); draw();
}

/* ---------- hook into the existing app ---------- */
var baseOpen = openProject;
openProject = function (id) {
  closeSheet(); baseOpen(id);
  if (!cur || cur.id !== id) return;
  loadExtras(); paintNotes(); paintCounters(); paintPhotos(); paintPlan(); renderExtrasLive();
};
var baseRender = render;
render = function () { baseRender(); renderExtrasLive(); };
$("homeBtn").addEventListener("click", closeSheet);

/* keep row notes on the right rows when the pattern is changed, and let Undo restore them */
var baseApply = applyItems;
applyItems = function (p, items) {
  var old = JSON.stringify(X(p).notes), err = baseApply(p, items);
  if (!err) {
    var was = JSON.parse(old), now = {};
    items.forEach(function (it, j) { if (it.old && was[it.old]) now[j + 1] = was[it.old]; });
    var u = JSON.parse(p.undo); u.notes = was; p.undo = JSON.stringify(u);
    p.x.notes = now; saveSoon(); paintNotes(); renderExtrasLive();
  }
  return err;
};
$("edUndo").addEventListener("click", function () {
  var u = cur && cur.undo ? JSON.parse(cur.undo) : null;
  if (u && u.notes) X(cur).notes = u.notes;
  setTimeout(function () { if (cur) { paintNotes(); renderExtrasLive(); saveSoon(); } }, 0);
}, true);

/* deleting a project also deletes its photos */
var baseDel = dbDel;
dbDel = function (id) {
  var p = projects.filter(function (q) { return q.id === id; })[0];
  return Promise.all((p ? X(p).photos : []).map(fileDelete)).then(function () { return baseDel(id); });
};

/* backups carry the new details (not photos or pattern files) */
var baseExport = toExport;
toExport = function (p) {
  var o = baseExport(p), x = JSON.parse(JSON.stringify(X(p))); delete x.photos; o.x = x; return o;
};
var baseParse = parseProject;
parseProject = function (o) {
  var p = baseParse(o), s = o.x, x = X(p);
  if (s && typeof s === "object") {
    if (Array.isArray(s.counters)) x.counters = s.counters.slice(0, 30).map(function (c) { return { name: String(c && c.name || "Counter").slice(0, 30), v: Math.max(0, parseInt(c && c.v, 10) || 0) }; });
    Object.keys(s.notes || {}).forEach(function (k) { if (+k >= 1 && typeof s.notes[k] === "string") x.notes[+k] = s.notes[k].slice(0, 300); });
    if (STATUS.indexOf(s.status) >= 0) { x.status = s.status; if (s.stSet) x.stSet = 1; }
    if (SHAPES[s.shape]) x.shape = s.shape;
    if (Array.isArray(s.stripes) && s.stripes.every(function (c) { return /^#[0-9a-f]{6}$/i.test(c); })) x.stripes = s.stripes.slice(0, 3);
    if (/^\d{4}-\d\d-\d\d$/.test(s.due)) x.due = s.due;
    if (s.ms > 0) x.ms = +s.ms;
    var c = s.chart;
    if (c && c.w >= 1 && c.w <= 60 && c.h >= 1 && c.h <= 80 && typeof c.cells === "string" && c.cells.length === c.w * c.h && /^[0-5]*$/.test(c.cells))
      x.chart = { w: c.w | 0, h: c.h | 0, cells: c.cells, row: Math.max(1, Math.min(c.h, c.row | 0)), edit: !!c.edit, colors: ["#fffafc"].concat(YARN.slice(0, 5)) };
  }
  return p;
};
/* the all-projects backup (buildBackup in index.html) also carries the yarn stash and activity */
var baseImport = importText;
importText = function (text) {
  var work;
  try {
    var o = JSON.parse(text);
    if (o && o.format === "knit-backup") work = loadExtras().then(function () {
      (Array.isArray(o.stash) ? o.stash : []).slice(0, 500).forEach(function (y) {
        if (y && y.id && !stash.items.some(function (q) { return q.id === y.id; })) stash.items.push({ id: String(y.id), name: String(y.name || "Yarn").slice(0, 80), color: String(y.color || "").slice(0, 80), weight: String(y.weight || "").slice(0, 80), n: Math.max(0, y.n | 0), hex: /^#[0-9a-f]{6}$/i.test(y.hex) ? y.hex : "#eb88b1" });
      });
      Object.keys(o.activity || {}).forEach(function (k) { var d = o.activity[k]; if (d && !activity.days[k]) activity.days[k] = { ms: +d.ms || 0, rows: +d.rows || 0, sessions: +d.sessions || 0 }; });
      return Promise.all([filePut(stash), filePut(activity)]).then(paintHome);
    });
  } catch (e) {}
  return Promise.all([baseImport(text), work]);
};

/* keep the knitting screen simple: every extra lives behind one "More" button */
(function () {
  var more = h("details", { id: "moreAll" }, [h("summary", { text: "More" })]), body = h("div", { "class": "pane" });
  more.appendChild(body);
  Array.prototype.slice.call(proj.children).forEach(function (c) {
    if (c.tagName === "DETAILS") body.appendChild(c);
  });
  proj.appendChild(more);
})();

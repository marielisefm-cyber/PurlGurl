"use strict";
/* More features: repeat tracker, yarn for a project, tools, real timer, all-time stats, shareable recap */
var moreBody = $("moreAll").lastChild;
function sec2(title) { var body = h("div"), d = h("details", {}, [h("summary", { text: title }), body]); moreBody.appendChild(d); return body; }
var repBox = sec2("Repeat tracker"), yarnBox = sec2("Yarn for this project");

/* ----- repeat tracker ----- */
var repRow = h("div", { "class": "row" });
$("note").parentNode.insertBefore(repRow, $("note"));
function reps(p) { var x = X(p); return x.reps || (x.reps = []); }
function paintRepRow() {
  repRow.textContent = "";
  if (!cur) return;
  reps(cur).forEach(function (r) {
    repRow.appendChild(btn(r.name + " " + r.v + (r.of ? "/" + r.of : "") + " +1", function () { r.v++; track(0); saveSoon(); paintRepRow(); paintReps(); }, "primary"));
  });
}
function paintReps() {
  var x = X(cur), list = reps(cur); repBox.textContent = "";
  repBox.appendChild(h("p", { "class": "hint", text: "Counts how many times you have worked a repeat, like 6 of 28. It shows as a button on the main screen." }));
  list.forEach(function (r) {
    repBox.appendChild(h("div", { "class": "item sp" }, [h("span", { "class": "pinfo", text: r.name + ": " + r.v + (r.of ? " of " + r.of : "") }),
      btn("−", function () { r.v = Math.max(0, r.v - 1); saveSoon(); paintReps(); paintRepRow(); }),
      btn("+", function () { r.v++; saveSoon(); paintReps(); paintRepRow(); }, "primary"),
      btn("×", function () { list.splice(list.indexOf(r), 1); saveSoon(); paintReps(); paintRepRow(); }, "danger")]));
  });
  var nm = input("text", "Name, like Raglan increase"), of = input("number", "How many repeats in all");
  nm.style.width = of.style.width = "100%";
  repBox.appendChild(nm); repBox.appendChild(of);
  repBox.appendChild(h("div", { "class": "row sp" }, [btn("Add repeat tracker", function () {
    if (!nm.value.trim()) { nm.focus(); return; }
    list.push({ name: nm.value.trim().slice(0, 40), v: 0, of: Math.max(0, Math.min(9999, parseInt(of.value, 10) || 0)) }); saveSoon(); paintReps(); paintRepRow();
  }, "primary")]));
}

/* ----- yarn for this project ----- */
function paintYarnBox() {
  var p = cur;
  loadExtras().then(function () {
    if (cur !== p) return;
    var x = X(p), list = x.yarn || (x.yarn = []); yarnBox.textContent = "";
    if (!stash.items.length) yarnBox.appendChild(h("p", { "class": "hint", text: "Add your yarn in the Yarn tab on the home screen first, then pick it here." }));
    list.forEach(function (a) {
      var y = stash.items.filter(function (q) { return q.id === a.id; })[0]; if (!y) return;
      var dot = h("span", { "class": "dot" }); dot.style.background = y.hex;
      yarnBox.appendChild(h("div", { "class": "item sp" }, [dot, h("span", { "class": "pinfo", text: y.name + " " + y.color + " · " + a.n + (a.n === 1 ? " skein" : " skeins") }), btn("×", function () { list.splice(list.indexOf(a), 1); saveSoon(); paintYarnBox(); }, "danger")]));
    });
    if (stash.items.length) {
      var sel = h("select", { "aria-label": "Yarn" }, stash.items.map(function (y) { return h("option", { value: y.id, text: y.name + (y.color ? " " + y.color : "") + " (" + Math.max(0, y.n - allocOf(y.id)) + " free)" }); }));
      var n = input("number", "Skeins"); n.value = 1;
      yarnBox.appendChild(h("div", { "class": "sp" }, [sel])); yarnBox.appendChild(field("Skeins", n));
      yarnBox.appendChild(h("div", { "class": "row sp" }, [btn("Use this yarn", function () {
        var k = Math.max(1, parseInt(n.value, 10) || 1), have = list.filter(function (a) { return a.id === sel.value; })[0];
        if (have) have.n += k; else list.push({ id: sel.value, n: k });
        saveSoon(); paintYarnBox();
      }, "primary")]));
      var over = stash.items.filter(function (y) { return allocOf(y.id) > y.n; });
      if (over.length) yarnBox.appendChild(h("p", { "class": "banner", text: "You have set aside more " + over[0].name + " than is in your stash." }));
    }
  });
}

/* ----- needles and tools (on the Yarn tab) ----- */
function paintTools(el) {
  var tools = stash.tools || (stash.tools = []);
  el.appendChild(h("h2", { text: "Needles and tools" }));
  tools.forEach(function (t) {
    el.appendChild(h("div", { "class": "card item", style: "flex-direction:row" }, [h("span", { "class": "pinfo" }, [h("b", { text: t.name + (t.size ? " · " + t.size : "") }), h("span", { "class": "hint", text: t.use ? "Used for " + t.use : "" })]),
      btn("×", function () { if (confirm("Remove " + t.name + "?")) { tools.splice(tools.indexOf(t), 1); saveStash(); } }, "danger")]));
  });
  var nm = input("text", "Needle or tool, like Circular 40 cm"), sz = input("text", "Size, like 4 mm"), use = input("text", "Used for (optional)");
  el.appendChild(h("div", { "class": "card" }, [h("h2", { text: "Add a tool" }), nm, sz, use, btn("Add tool", function () {
    if (!nm.value.trim()) { nm.focus(); return; }
    tools.push({ id: uid(), name: nm.value.trim(), size: sz.value.trim(), use: use.value.trim() }); saveStash();
  }, "primary")]));
}

/* ----- real timer ----- */
var timerBtn = btn("Start timer", toggleTimer);
openBox.appendChild(timerBtn);
var tick = null;
function clock(ms) { var s = Math.floor(ms / 1000), m = Math.floor(s / 60); return (m >= 60 ? Math.floor(m / 60) + ":" + ("0" + (m % 60)).slice(-2) : m) + ":" + ("0" + (s % 60)).slice(-2); }
function paintTimerBtn() {
  clearInterval(tick); if (!cur) return;
  var st = X(cur).timerStart;
  if (!st) { timerBtn.textContent = "Start timer"; timerBtn.removeAttribute("aria-pressed"); return; }
  timerBtn.setAttribute("aria-pressed", "true");
  var upd = function () { timerBtn.textContent = "Pause " + clock(Date.now() - st); }; upd(); tick = setInterval(upd, 1000);
}
function toggleTimer() {
  var x = X(cur), now = Date.now();
  if (x.timerStart) {
    var ms = Math.min(now - x.timerStart, 12 * 3600000), d = activity.days[dayKey(new Date())] || (activity.days[dayKey(new Date())] = { ms: 0, rows: 0, sessions: 0 });
    d.ms += ms; d.sessions++; x.ms += ms; activity.last = now; x.timerStart = undefined;
    loadExtras().then(function () { return filePut(activity); }).catch(function () { flashSaved(false); });
  } else { x.timerStart = now; if (!x.status) x.status = "In progress"; }
  saveSoon(); paintTimerBtn();
}

/* ----- all-time stats and sharing ----- */
function allDays() { return Object.keys(activity.days).sort(); }
function bestWeek() {
  var keys = allDays(), best = { ms: 0, end: null };
  keys.forEach(function (k) {
    var sum = 0; for (var i = 0; i < 7; i++) { var dt = new Date(k + "T12:00"); dt.setDate(dt.getDate() - i); var d = activity.days[dayKey(dt)]; if (d) sum += d.ms; }
    if (sum > best.ms) best = { ms: sum, end: k };
  });
  return best;
}
function nice(k) { return new Date(k + "T12:00").toLocaleDateString(undefined, { month: "short", day: "numeric" }); }
function paintRecapExtras(el) {
  var keys = allDays(), all = { ms: 0, rows: 0, sessions: 0 };
  keys.forEach(function (k) { var d = activity.days[k]; all.ms += d.ms; all.rows += d.rows; all.sessions += d.sessions; });
  var weeks = keys.length ? Math.max(1, Math.ceil((new Date(daysAgo(0) + "T12:00") - new Date(keys[0] + "T12:00")) / 86400000 / 7 + 0.01)) : 1, bw = bestWeek();
  var done = projects.filter(function (p) { return statusOf(p) === "Done"; }).length;
  var rowsOf = [["All time", dur(all.ms)], ["Rows", String(all.rows)], ["Sessions", String(all.sessions)], ["Projects finished", String(done)], ["Average per week", dur(all.ms / weeks)], ["Best week", bw.end ? dur(bw.ms) + " (" + nice(daysAgo(0) > bw.end ? bw.end : bw.end) + ")" : "none yet"]];
  el.appendChild(h("div", { "class": "card" }, [h("h2", { text: "All time" })].concat(rowsOf.map(function (r) { return h("div", { "class": "item", style: "justify-content:space-between" }, [h("span", { text: r[0] }), h("b", { text: r[1] })]); }))));
  el.appendChild(h("div", { "class": "row" }, [btn("Share this recap", shareRecap, "primary")]));
  el.appendChild(h("p", { "class": "hint", id: "shareMsg", role: "status" }));
}
function rr(ctx, x, y, w, hh, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + hh, r); ctx.arcTo(x + w, y + hh, x, y + hh, r); ctx.arcTo(x, y + hh, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function recapBlob() {
  var t = totals(recapDays), W = 1080, H = 1350, c = h("canvas"), ctx;
  c.width = W; c.height = H; ctx = c.getContext("2d");
  var title = recapDays === 7 ? "Week recap" : recapDays === 30 ? "Month recap" : "Year recap";
  return document.fonts.load("700 60px Fredoka").then(function () { return document.fonts.load("500 40px Fredoka"); }).then(function () {
    ctx.fillStyle = "#f7e1ea"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#efcbda"; for (var yy = 20; yy < H; yy += 44) for (var xx = 20; xx < W; xx += 44) { ctx.beginPath(); ctx.arc(xx, yy, 3, 0, 7); ctx.fill(); }
    ctx.fillStyle = "#fffafc"; rr(ctx, 60, 60, W - 120, H - 120, 60); ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = "#e9bfd0"; ctx.stroke();
    ctx.fillStyle = "#3f1521"; ctx.textAlign = "center"; ctx.font = "700 92px Fredoka, sans-serif"; ctx.fillText(title, W / 2, 400);
    ctx.fillStyle = "#7a4a5b"; ctx.font = "500 40px Fredoka, sans-serif"; ctx.fillText(nice(daysAgo(recapDays - 1)) + " to " + nice(daysAgo(0)), W / 2, 465);
    var knit = t.list.filter(function (d) { return d.ms || d.rows || d.sessions; }).length, tiles = [[dur(t.ms), "knitting", "#e9adca"], [String(t.rows), "rows", "#d9d9ae"], [String(knit), knit === 1 ? "day" : "days", "#f8dbe7"]];
    tiles.forEach(function (tl, i) {
      var x0 = 110 + i * 295; ctx.fillStyle = tl[2]; rr(ctx, x0, 520, 270, 200, 40); ctx.fill();
      ctx.fillStyle = "#3f1521"; ctx.font = "700 70px Fredoka, sans-serif"; ctx.fillText(tl[0], x0 + 135, 625); ctx.font = "500 36px Fredoka, sans-serif"; ctx.fillText(tl[1], x0 + 135, 680);
    });
    var list = t.list, max = Math.max.apply(null, list.map(function (d) { return d.ms; }).concat(1));
    if (recapDays === 365) { var wk = []; for (var i = 0; i < 365; i += 7) wk.push({ ms: list.slice(i, i + 7).reduce(function (a, d) { return a + d.ms; }, 0) }); list = wk; max = Math.max.apply(null, list.map(function (d) { return d.ms; }).concat(1)); }
    var bwid = 840 / list.length; ctx.fillStyle = "#b95f7d";
    list.forEach(function (d, i) { var bh = Math.max(6, d.ms / max * 260); rr(ctx, 120 + i * bwid + 2, 1040 - bh, Math.max(4, bwid - 4), bh, Math.min(10, bwid / 2)); ctx.fill(); });
    ctx.fillStyle = "#3f1521"; ctx.font = "700 54px Fredoka, sans-serif"; ctx.fillText("PurlGurl", W / 2, 1180);
    var svg = MASCOT.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" ');
    return new Promise(function (res) {
      var im = new Image(); im.onload = function () { ctx.drawImage(im, W / 2 - 100, 130, 200, 200); res(); }; im.onerror = res;
      im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    });
  }).then(function () { return new Promise(function (res) { c.toBlob(res, "image/png"); }); });
}
function shareRecap() {
  var msg = $("shareMsg"); msg.textContent = "Making your picture...";
  recapBlob().then(function (blob) {
    var file = new File([blob], "PurlGurl-recap.png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file] }).then(function () { msg.textContent = ""; });
    var u = URL.createObjectURL(blob); window.open(u, "_blank"); msg.textContent = "Press and hold the picture, then tap Save to Photos.";
  }).catch(function (e) { msg.textContent = e && e.name === "AbortError" ? "" : "Could not make the picture."; });
}

/* ----- hook into the existing app ----- */
var baseRel = renderExtrasLive;
renderExtrasLive = function () { baseRel(); paintRepRow(); };
var baseOpen2 = openProject;
openProject = function (id) { baseOpen2(id); if (cur && cur.id === id) { paintReps(); paintYarnBox(); paintTimerBtn(); paintRepRow(); } };
$("homeBtn").addEventListener("click", function () { clearInterval(tick); });

var baseParse2 = parseProject;
parseProject = function (o) {
  var p = baseParse2(o), s = o.x, x = X(p);
  if (s && typeof s === "object") {
    if (Array.isArray(s.reps)) x.reps = s.reps.slice(0, 20).map(function (r) { return { name: String(r && r.name || "Repeat").slice(0, 40), v: Math.max(0, parseInt(r && r.v, 10) || 0), of: Math.max(0, parseInt(r && r.of, 10) || 0) }; });
    if (Array.isArray(s.yarn)) x.yarn = s.yarn.slice(0, 30).filter(function (a) { return a && typeof a.id === "string"; }).map(function (a) { return { id: a.id, n: Math.max(1, parseInt(a.n, 10) || 1) }; });
  }
  return p;
};
$("bkAll").addEventListener("click", function () {
  loadExtras().then(flush).then(function () { setTimeout(function () { var o = JSON.parse($("bkText").value); o.tools = stash.tools || []; $("bkText").value = JSON.stringify(o); }, 5); });
});
var baseImport2 = importText;
importText = function (text) {
  try {
    var o = JSON.parse(text);
    if (o && o.format === "knit-backup" && Array.isArray(o.tools)) loadExtras().then(function () {
      stash.tools = stash.tools || [];
      o.tools.slice(0, 200).forEach(function (t) { if (t && t.id && !stash.tools.some(function (q) { return q.id === t.id; })) stash.tools.push({ id: String(t.id), name: String(t.name || "Tool").slice(0, 80), size: String(t.size || "").slice(0, 40), use: String(t.use || "").slice(0, 80) }); });
      return filePut(stash);
    });
  } catch (e) {}
  baseImport2(text);
};

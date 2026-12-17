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
  return document.fonts.load("700 60px Corben").then(function () { return document.fonts.load("400 40px Corben"); }).then(function () {
    ctx.fillStyle = "#fffde7"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#b8e5ec"; for (var yy = 20; yy < H; yy += 44) for (var xx = 20; xx < W; xx += 44) { ctx.beginPath(); ctx.arc(xx, yy, 3, 0, 7); ctx.fill(); }
    ctx.fillStyle = "#fffef6"; rr(ctx, 60, 60, W - 120, H - 120, 60); ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = "#e2d3b0"; ctx.stroke();
    ctx.fillStyle = "#482521"; ctx.textAlign = "center"; ctx.font = "700 92px Corben, Georgia, serif"; ctx.fillText(title, W / 2, 400);
    ctx.fillStyle = "#7b5a52"; ctx.font = "400 40px 'Helvetica Neue', Helvetica, Arial, sans-serif"; ctx.fillText(nice(daysAgo(recapDays - 1)) + " to " + nice(daysAgo(0)), W / 2, 465);
    var knit = t.list.filter(function (d) { return d.ms || d.rows || d.sessions; }).length, tiles = [[dur(t.ms), "knitting", "#eb88b1"], [String(t.rows), "rows", "#b8e5ec"], [String(knit), knit === 1 ? "day" : "days", "#fbe3ee"]];
    tiles.forEach(function (tl, i) {
      var x0 = 110 + i * 295; ctx.fillStyle = tl[2]; rr(ctx, x0, 520, 270, 200, 40); ctx.fill();
      ctx.fillStyle = "#482521"; ctx.font = "700 70px Corben, Georgia, serif"; ctx.fillText(tl[0], x0 + 135, 625); ctx.font = "400 36px 'Helvetica Neue', Helvetica, Arial, sans-serif"; ctx.fillText(tl[1], x0 + 135, 680);
    });
    var list = t.list, max = Math.max.apply(null, list.map(function (d) { return d.ms; }).concat(1));
    if (recapDays === 365) { var wk = []; for (var i = 0; i < 365; i += 7) wk.push({ ms: list.slice(i, i + 7).reduce(function (a, d) { return a + d.ms; }, 0) }); list = wk; max = Math.max.apply(null, list.map(function (d) { return d.ms; }).concat(1)); }
    var bwid = 840 / list.length; ctx.fillStyle = "#6182e4";
    list.forEach(function (d, i) { var bh = Math.max(6, d.ms / max * 260); rr(ctx, 120 + i * bwid + 2, 1040 - bh, Math.max(4, bwid - 4), bh, Math.min(10, bwid / 2)); ctx.fill(); });
    ctx.fillStyle = "#482521"; ctx.font = "700 54px Corben, Georgia, serif"; ctx.fillText("PurlGurl", W / 2, 1180);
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

/* ---------- beginner help: tap a word to learn it, and the Oops guide ---------- */
function yt(q) { return "https://www.youtube.com/results?search_query=" + encodeURIComponent(q); }
var TERMS = {
  rs: ["RS: right side", "The side that shows on the outside when it is worn.", "knitting right side wrong side"],
  ws: ["WS: wrong side", "The inside of your work.", "knitting right side wrong side"],
  k: ["K: knit", "Put the right needle into the front of the next stitch, wrap the yarn around it, and pull the loop through. A number after it, like K2, means knit that many stitches.", "how to knit stitch for beginners"],
  p: ["P: purl", "Like a knit, but the yarn is in front and the needle goes into the stitch from the right. A number after it, like P2, means purl that many stitches.", "how to purl stitch for beginners"],
  st: ["St, sts: stitch, stitches", "One loop on your needle. Sts is the plural.", "how to count knitting stitches"],
  kfb: ["Kfb: knit front and back", "An increase. Knit into the front of the stitch, but do not drop it. Then knit into the back of the same stitch, and drop it. One stitch becomes two.", "how to kfb knit front and back"],
  k2tog: ["K2tog: knit 2 together", "A decrease. Put the right needle through the next 2 stitches at once and knit them as one. You end up with one stitch fewer.", "how to k2tog knit 2 together"],
  k3tog: ["K3tog: knit 3 together", "A decrease. Knit the next 3 stitches together as one. You end up with 2 stitches fewer.", "how to k3tog"],
  p2tog: ["P2tog: purl 2 together", "A decrease. Purl the next 2 stitches together as one.", "how to p2tog purl 2 together"],
  skp: ["Skp: slip, knit, pass over", "A decrease. Slip 1 stitch knit-wise, knit the next stitch, then lift the slipped stitch over it and off.", "how to skp slip knit pass over"],
  ssk: ["Ssk: slip, slip, knit", "A decrease. Slip 2 stitches knit-wise one at a time, then put the left needle through the front of both and knit them together.", "how to ssk"],
  yo: ["Yo: yarn over", "Bring the yarn over the right needle to make a new stitch and a little hole.", "how to yarn over knitting"],
  m1: ["M1: make 1", "An increase. Lift the strand between two stitches onto the left needle and knit it through the back.", "how to M1 make one knitting"],
  m1l: ["M1L: make 1 left", "An increase that leans left. Lift the strand between stitches onto the left needle from front to back, and knit it through the back loop.", "how to m1l make one left"],
  m1r: ["M1R: make 1 right", "An increase that leans right. Lift the strand between stitches onto the left needle from back to front, and knit it through the front loop.", "how to m1r make one right"],
  slip: ["Slip", "Move a stitch from the left needle to the right needle without knitting it. 'Purl-wise' means put the needle in as if to purl.", "how to slip a stitch knitting"],
  wyif: ["Wyif: with yarn in front", "Hold the working yarn in front of your work, toward you.", "knitting with yarn in front wyif"],
  wyib: ["Wyib: with yarn in back", "Hold the working yarn behind your work, away from you.", "knitting with yarn in back wyib"],
  pm: ["Pm: place marker", "Put a stitch marker on the right needle. It marks a spot you need to find again.", "how to use stitch markers knitting"],
  sm: ["Sm: slip marker", "When you get to the marker, move it from the left needle to the right needle.", "how to use stitch markers knitting"],
  co: ["CO: cast on", "Make the first stitches on your needle.", "how to cast on knitting for beginners"],
  bo: ["BO: bind off", "Finish the edge so the stitches do not unravel.", "how to bind off knitting for beginners"],
  rep: ["Rep: repeat", "Do the steps again as many times as it says.", "how to read knitting pattern repeats"],
  tbl: ["Tbl: through the back loop", "Put the needle into the back of the stitch instead of the front. It twists the stitch.", "knit through back loop tbl"]
};
var TERM_RE = /\b(k2tog|k3tog|p2tog|kfb|skp|ssk|wyif|wyib|m1l|m1r|m1|yo|sts?|rs|ws|slip|sm|pm|tbl|co|bo|rep|k\d*|p\d*)\b/gi;
function termKey(w) { w = w.toLowerCase(); if (/^k\d+$/.test(w)) return "k"; if (/^p\d+$/.test(w)) return "p"; return w === "sts" ? "st" : w; }
var tipEl = null;
function closeTip() { if (tipEl) { tipEl.remove(); tipEl = null; } }
function showTip(key) {
  var t = TERMS[key]; if (!t) return; closeTip();
  tipEl = h("div", { "class": "tipbox", role: "dialog", "aria-label": t[0] }, [h("b", { text: t[0] }), h("p", { text: t[1] }),
    h("div", { "class": "row" }, [h("a", { "class": "btn2", href: yt(t[2]), target: "_blank", rel: "noopener", text: "Watch a video" }), btn("Got it", closeTip, "primary")])]);
  document.body.appendChild(tipEl);
}
function linkify() {
  var el = $("instr"), text = el.textContent, last = 0, m;
  if (!text) return;
  el.textContent = "";
  TERM_RE.lastIndex = 0;
  while ((m = TERM_RE.exec(text))) {
    var key = termKey(m[0]); if (!TERMS[key]) continue;
    if (m.index > last) el.appendChild(document.createTextNode(text.slice(last, m.index)));
    el.appendChild(h("button", { type: "button", "class": "term", text: m[0], on: { click: (function (k) { return function () { showTip(k); }; })(key) } }));
    last = m.index + m[0].length;
  }
  el.appendChild(document.createTextNode(text.slice(last)));
}
var baseRel2 = renderExtrasLive;
renderExtrasLive = function () {
  baseRel2(); linkify();
  var ll = cur && X(cur).lifelines;
  if (ll && ll.length) progPic.appendChild(h("p", { "class": "hint", text: "Last lifeline: row " + ll[ll.length - 1] }));
};
$("homeBtn").addEventListener("click", closeTip);
$("done").addEventListener("click", closeTip); $("back").addEventListener("click", closeTip);

var GUIDE = [
  { title: "I dropped a stitch", video: "how to fix a dropped stitch knitting",
    steps: ["Stop, and do not pull on the yarn. Lay your work down flat.", "Find the loose loop and the little ladder of bars above it. This is only easy to fix if it is a few rows down.",
      "Take a crochet hook, or the tip of a spare needle. Put it through the loose loop from front to back.", "Catch the lowest bar of the ladder and pull it through the loop. That makes the stitch again.",
      "Repeat with each bar, working up the ladder.", "Put the last stitch back on your left needle, not twisted: the front leg of the loop goes toward you."],
    note: "Garter stitch (knit every row) is trickier because the ladder switches between bumps and bars. If it is more than 2 rows down or it looks confusing, tink back instead (below), or send me a photo in chat." },
  { title: "I have an extra stitch", video: "how to fix an extra stitch knitting",
    steps: ["Count your stitches again, slowly. Put a marker or scrap yarn every 10 stitches to make counting easier.", "Check the pattern. Did you do an increase twice? Is there a hole, which means a yarn over by accident?",
      "If you just did it, tink back (below) to the mistake and redo it.", "If it is rows back, knit 2 stitches together (k2tog) on your next row, close to the extra stitch. In garter it hides well.",
      "Tell the app: tap More, then 'Lost your place?', and under 'I have' type your real stitch count."] },
  { title: "I am missing a stitch", video: "how to fix a missing stitch knitting",
    steps: ["Count again, slowly, to be sure.", "Look for a dropped stitch, a stitch you skipped, or an increase you forgot.", "If it is a dropped stitch, pick it up (see 'I dropped a stitch').",
      "If you just did it, tink back (below) to the mistake and redo it.", "If it is rows back and you cannot find it, add one stitch on your next row with M1 (make 1), close to the edge.",
      "Tell the app: tap More, then 'Lost your place?', and under 'I have' type your real stitch count."] },
  { title: "How to tink back (knit backwards)", video: "how to tink knitting",
    note: "Tink is knit spelled backwards. Do it slowly. Rows with yarn overs or decreases are trickier, so watch the video first.",
    steps: ["Hold the needle with your stitches in your right hand, and keep the yarn at the back. In garter that is true for every stitch.", "Put the left needle tip into the stitch below the first stitch on the right needle, from front to back.",
      "Slide the top stitch off the right needle, and gently pull the yarn to undo it. The stitch below is now on the left needle.", "Repeat until you reach the mistake.",
      "If you finish undoing a whole row, switch the needle with the stitches back into your right hand and keep going.", "In the app, tap Back once for each row you undo, so your row number matches your work."] },
  { title: "Lifelines (a safety line)", video: "how to add a lifeline knitting", lifeline: true,
    note: "A lifeline is a thin thread run through one finished row. If you ever have to rip back, you only unravel down to the thread, and the stitches are held safe.",
    steps: ["Pick a finished row. Good times are after a hard section, or every 20 to 30 rows.", "Thread a long piece of smooth thin thread onto a tapestry needle. Dental floss or sewing thread works. Use a color you can see against your yarn.",
      "Slide the needle through every stitch on your needle. On a circular needle you can run it along the cable too.", "Leave tails at both ends and keep knitting.",
      "To rip back, pull your needle out and unravel down to the thread. Then put the stitches back on your needle, not twisted. A needle one size smaller helps.", "Tap the button below so the app remembers which row it was."] },
  { title: "I lost my place in the pattern", video: "how to count rows garter stitch",
    steps: ["In garter stitch, each ridge (bump line) along the edge is 2 rows.", "Count the ridges and multiply by 2. If there is one extra bump on the needle, add 1.",
      "In the app, tap More, then 'Lost your place?', type the row number and tap Go.", "Tip: put a pin or marker on the right side (RS) so you always know which side you are on."] },
  { title: "How do I count my stitches?", video: "how to count stitches knitting",
    steps: ["Slide the stitches along the needle and count each one as you touch it.", "Put a marker or a bit of scrap yarn every 10 stitches, then count the groups.", "On a knit side, count the little V's. In garter, count the bumps.",
      "Type your count into the app: More, then 'Lost your place?', then 'I have'."] }
];
function openOops() {
  var box = openSheet("Oops, help!");
  box.appendChild(h("p", { "class": "instr", text: "Take a breath. Almost everything in knitting can be fixed. What happened?" }));
  GUIDE.forEach(function (g) {
    var kids = [h("summary", { text: g.title })];
    if (g.note) kids.push(h("p", { "class": "hint", text: g.note }));
    kids.push(h("ol", { "class": "steps" }, g.steps.map(function (t) { return h("li", { text: t }); })));
    if (g.lifeline) {
      var msg = h("p", { "class": "hint", role: "status" }), show = function () { var ll = X(cur).lifelines || []; msg.textContent = ll.length ? "Lifelines at rows: " + ll.join(", ") + ". To go back to one, tap More, 'Lost your place?', and type the row." : "No lifelines yet."; };
      kids.push(btn("I just put a lifeline in", function () {
        var n = cur.progress.idx; if (n < 1) { msg.textContent = "Finish at least one row first."; return; }
        var ll = X(cur).lifelines || (X(cur).lifelines = []); if (ll.indexOf(n) < 0) ll.push(n); saveSoon(); show(); renderExtrasLive();
      }, "primary")); kids.push(msg); show();
    }
    kids.push(h("a", { "class": "btn2", href: yt(g.video), target: "_blank", rel: "noopener", text: "Watch a video" }));
    box.appendChild(h("details", { "class": "oops" }, kids));
  });
  box.appendChild(h("p", { "class": "hint", text: "Videos need internet. Still stuck? Send me a photo in chat." }));
}
openBox.appendChild(btn("Oops, help!", openOops));

var baseParse3 = parseProject;
parseProject = function (o) {
  var p = baseParse3(o), s = o.x;
  if (s && Array.isArray(s.lifelines)) X(p).lifelines = s.lifelines.filter(function (n) { return isInt(n) && n >= 1 && n <= 20000; }).slice(0, 50);
  return p;
};

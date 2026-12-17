"use strict";
/* Archive: finished projects move out of the Projects list into their own tab. Saved on this phone. */
function isArch(p) { return !!(p.x && p.x.archived); }
function fdate(t) { return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }); }
function totalRows(p) { return p.data.sections.reduce(function (a, s) { return a + s.rows.length; }, 0); }
function isFinished(p) { return p.progress.idx >= totalRows(p); }

/* the Projects tab hides archived projects */
var baseHome3 = renderHome;
renderHome = function () {
  var all = projects;
  projects = all.filter(function (p) { return !isArch(p); });
  try { baseHome3(); } finally { projects = all; }
};

/* remember the day a project's last row was done */
$("done").addEventListener("click", function () {
  setTimeout(function () { if (cur && isFinished(cur) && !X(cur).finished) { X(cur).finished = Date.now(); saveSoon(); } }, 0);
});

/* archive tab */
panes.archive = h("div", { "class": "pane" });
home.appendChild(panes.archive);
tabs.insertBefore(h("button", { type: "button", role: "tab", "data-t": "archive", text: "Archive", on: { click: function () { tab = "archive"; paintHome(); } } }), tabs.children[1]);
var archUrls = [];
var basePaint3 = paintHome;
paintHome = function () { basePaint3(); if (tab === "archive") paintArchive(); };

function setArchived(p, on) {
  var x = X(p);
  if (on) { x.archived = Date.now(); if (isFinished(p)) { x.status = "Done"; if (!x.finished) x.finished = x.archived; } }
  else { delete x.archived; p.updated = Date.now(); }
}
function paintArchive() {
  var el = panes.archive; el.textContent = "";
  archUrls.forEach(function (u) { URL.revokeObjectURL(u); }); archUrls = [];
  var list = projects.filter(isArch).sort(function (a, b) { return X(b).archived - X(a).archived; });
  if (!list.length) {
    el.appendChild(h("p", { "class": "hint", text: "Nothing here yet. When you finish a project, tap Move to archive on its screen and it will be kept here." }));
    return;
  }
  var rows = list.reduce(function (a, p) { return a + totalRows(p) * (isFinished(p) ? 1 : 0); }, 0), ms = list.reduce(function (a, p) { return a + (X(p).ms || 0); }, 0);
  el.appendChild(h("p", { "class": "hint", text: list.length + (list.length === 1 ? " project" : " projects") + " finished" + (rows ? " · " + rows.toLocaleString() + " rows" : "") + (ms >= 60000 ? " · " + dur(ms) + " knitting" : "") }));
  list.forEach(function (p) {
    var x = X(p); if (!p.rows) expand(p);
    var pic = h("span", { "class": "apic" });
    pic.innerHTML = progressSvg(p);
    if (x.photos.length) fileGet(x.photos[x.photos.length - 1]).then(function (r) {
      if (!r) return; var u = URL.createObjectURL(r.blob); archUrls.push(u);
      pic.textContent = ""; pic.appendChild(h("img", { src: u, alt: "" }));
    });
    var bits = [isFinished(p) ? "Finished " + fdate(x.finished || x.archived) : "Archived " + fdate(x.archived) + " · " + statusOf(p)];
    if (x.ms >= 60000) bits.push(dur(x.ms) + " knitting");
    var open = h("button", { type: "button", "class": "aopen", on: { click: function () { openProject(p.id); } } }, [pic, h("span", { "class": "pinfo" }, [h("b", { text: p.name }), h("span", { "class": "sub", text: bits.join(" · ") })])]);
    el.appendChild(h("div", { "class": "card aitem" }, [open, btn("Move back to projects", function () {
      setArchived(p, false); dbPut(p).then(function () { flashSaved(true); paintArchive(); }, function () { flashSaved(false); });
    })]));
  });
}

/* archive button on the project screen */
function archiveCur() {
  var p = cur; if (!p) return;
  var on = !isArch(p);
  if (on && !isFinished(p) && !confirm("This project is not finished yet. Move it to the archive anyway?")) return;
  setArchived(p, on); saveSoon();
  tab = on ? "archive" : "projects";
  $("homeBtn").click();
}
var archBtn = btn("Move to archive", archiveCur);
var delRow = $("delBtn").parentNode;
delRow.parentNode.insertBefore(h("div", { "class": "row" }, [archBtn]), delRow);

/* when every row is done, offer the archive right on the project screen */
var archPrompt = h("div", { "class": "card cont", hidden: "" }, [h("p", { "class": "instr", text: "You finished it! Want to keep it in your archive?" }), h("button", { type: "button", "class": "bigbtn", on: { click: archiveCur } }, [h("b", { text: "Move to archive" })])]);
proj.insertBefore(archPrompt, progPic);
var baseRel3 = renderExtrasLive;
renderExtrasLive = function () {
  baseRel3();
  if (!cur) return;
  archPrompt.hidden = !(isFinished(cur) && !isArch(cur));
  archBtn.textContent = isArch(cur) ? "Move back to projects" : "Move to archive";
};

/* backups keep the archive flag */
var baseParse4 = parseProject;
parseProject = function (o) {
  var p = baseParse4(o), s = o.x, x = X(p);
  if (s && typeof s === "object") {
    if (isInt(s.archived) && s.archived > 0) x.archived = s.archived;
    if (isInt(s.finished) && s.finished > 0) x.finished = s.finished;
  }
  return p;
};

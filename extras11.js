"use strict";
/* A backup you can keep: saves a real file, and says when the last one was. */
(function () {
var KEY = "pg_lastbk";
function lastBk() { try { return +localStorage.getItem(KEY) || 0; } catch (e) { return 0; } }
function setBk() { try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {} }
function daysOld(ms) { return Math.floor((Date.now() - ms) / 86400000); }
function stamp() { var d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; }; return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); }
function ago() { var m = lastBk(); if (!m) return "No backup saved yet"; var n = daysOld(m); return "Last backup " + (n <= 0 ? "today" : n === 1 ? "yesterday" : n + " days ago"); }

var det = $("bkAll").closest("details"), msg = $("bkMsg");
var stale = function () { var m = lastBk(); return !m || daysOld(m) >= 14; };

function writeFile() {
  var text = $("bkText").value;
  if (!text) { msg.textContent = "Could not build the backup. Try again."; return; }
  var name = "PurlGurl backup " + stamp() + ".json", blob = new Blob([text], { type: "application/json" }), file = null;
  try { file = new File([blob], name, { type: "application/json" }); } catch (e) {}
  var done = function (what) { setBk(); paintNote(); paintLine(); msg.textContent = what; };
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: name }).then(function () { done("Saved. Keep it in Files or iCloud."); },
      function () { msg.textContent = "Not saved. Tap Save backup file again, then pick Save to Files."; });
    return;
  }
  var url = URL.createObjectURL(blob), a = h("a", { href: url, download: name });
  document.body.appendChild(a); a.click();
  setTimeout(function () { try { document.body.removeChild(a); } catch (e) {} URL.revokeObjectURL(url); }, 3000);
  done("Saved to your files.");
}
function saveFlow() { msg.textContent = "Building your backup\u2026"; $("bkAll").click(); setTimeout(writeFile, 500); }

var line = h("p", { "class": "hint bkline" });
function paintLine() { line.textContent = ago() + "."; }
var saveBtn = btn("Save backup file", saveFlow, "primary");
(function () {
  var old = det.querySelector("p.hint");
  if (old) old.textContent = "Everything lives on this phone only. Save a backup file every couple of weeks and keep it in Files or iCloud. To restore it, open the file, copy the text and paste it into Import by pasting text. Pattern files and photos are not in the backup.";
  det.insertBefore(h("div", { "class": "row sp" }, [saveBtn]), det.querySelector("p.hint").nextSibling);
  det.insertBefore(line, det.querySelector(".row.sp").nextSibling);
  paintLine();
})();

/* A quiet nudge on the home screen when the backup is old */
var note = h("div", { "class": "bknote", hidden: "" });
note.appendChild(h("span", { "class": "bkt" }));
note.appendChild(btn("Save backup", function () { det.open = true; det.scrollIntoView({ block: "center" }); saveFlow(); }));
panes.projects.insertBefore(note, panes.projects.firstChild);
function paintNote() {
  var show = stale() && projects.length > 0;
  note.hidden = !show;
  if (show) note.querySelector(".bkt").textContent = lastBk() ? ago() + ". Keep a copy safe." : "No backup yet. Your projects live only on this phone.";
}
var basePaint11 = paintHome;
paintHome = function () { basePaint11(); paintNote(); };
paintNote();
})();

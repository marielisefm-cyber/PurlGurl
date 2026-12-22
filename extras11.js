"use strict";
/* A backup you can keep: saves a real file, and says when the last one was. */
(function () {
var KEY = "pg_lastbk", KIND = "pg_lastbk_small";
function lastBk() { try { return +localStorage.getItem(KEY) || 0; } catch (e) { return 0; } }
function setBk() { try { localStorage.setItem(KEY, String(Date.now())); localStorage.setItem(KIND, ready && ready.blob ? "0" : "1"); } catch (e) {} }
function wasSmall() { try { return localStorage.getItem(KIND) === "1"; } catch (e) { return false; } }
function daysOld(ms) { return Math.floor((Date.now() - ms) / 86400000); }
function stamp() { var d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; }; return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); }
function ago() { var m = lastBk(); if (!m) return "No backup saved yet"; var n = daysOld(m); return "Last backup " + (n <= 0 ? "today" : n === 1 ? "yesterday" : n + " days ago") + (wasSmall() ? ", without photos" : ""); }

var det = $("bkAll").closest("details"), msg = $("bkMsg");
var stale = function () { var m = lastBk(); return !m || daysOld(m) >= 14; };

/* Two taps on purpose. Tap 1 builds the whole backup and checks it. Tap 2 opens the Share menu straight
   from your tap: the iPhone only opens it properly when it comes directly from a tap, not after a wait. */
var ready = null;
function fileOf(r) { try { return new File([r.blob || r.text], r.name, { type: r.blob ? "application/zip" : "application/json" }); } catch (e) { return null; } }
function canShareFile(f) { try { return !!(f && navigator.canShare && navigator.canShare({ files: [f] })); } catch (e) { return false; } }
function done(what) { setBk(); paintNote(); paintLine(); msg.textContent = what; }
function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }
function mb(n) { return n < 1e6 ? "under 1 MB" : Math.round(n / 1e6) + " MB"; }
var running = false;
/* full = photos and pattern files too, in one zip; otherwise the small text backup */
function saveFlow(full) {
  if (running) return;
  running = true; ready = null; shareBtn.hidden = true; $("bkText").hidden = true; $("bkCopy").hidden = true; msg.textContent = "Building your backup\u2026";
  buildBackup().then(function (text) {
    var o = JSON.parse(text);
    if (!o || o.format !== "knit-backup" || !Array.isArray(o.projects) || o.projects.length !== projects.length) throw new Error("The backup came out incomplete, so it was not saved. Try again.");
    if (!full) {
      $("bkText").value = text; $("bkText").hidden = false; $("bkCopy").hidden = false;
      return { text: text, o: o, name: "PurlGurl small backup " + stamp() + ".json" };
    }
    return fullBackup.build(text, function (i, n) { msg.textContent = "Packing photos and files: " + i + " of " + n + "\u2026"; }).then(function (r) {
      return { blob: r.blob, o: o, files: r.files, missed: r.missed, name: "PurlGurl full backup " + stamp() + ".zip" };
    });
  }).then(function (r) {
    var o = r.o; ready = r;
    var what = plural(o.projects.length, "project", "projects") + ", " + plural((o.stash || []).length, "yarn", "yarns") + ", " + plural(((o.library || {}).pats || []).length, "library pattern", "library patterns") + (r.blob ? ", " + plural(r.files, "photo or file", "photos and files") + " (" + mb(r.blob.size) + ")" : "");
    var miss = r.missed && r.missed.length ? " Not included, because they could not be read: " + r.missed.slice(0, 5).join("; ") + (r.missed.length > 5 ? "; and " + (r.missed.length - 5) + " more" : "") + "." : "";
    var f = fileOf(ready);
    if (canShareFile(f)) { msg.textContent = "Backup ready: " + what + ". Now tap Save to Files, then pick Save to Files in the menu." + miss; shareBtn.hidden = false; return; }
    var url = URL.createObjectURL(r.blob || new Blob([r.text], { type: "application/json" })), a = h("a", { href: url, download: r.name });
    document.body.appendChild(a); a.click();
    setTimeout(function () { try { document.body.removeChild(a); } catch (e) {} URL.revokeObjectURL(url); }, 60000);
    done("Saved to your files: " + what + "." + miss);
  }).catch(function (e) { msg.textContent = ((e && e.message) || "Could not build the backup. Try again.") + (full ? " If it keeps happening, save a small backup instead." : ""); })
    .then(function () { running = false; });
}
function shareNow() {
  var f = ready && fileOf(ready);
  if (!f) { saveFlow(true); return; }
  navigator.share({ files: [f] }).then(function () { shareBtn.hidden = true; done("Saved. Keep it in Files or iCloud."); },
    function () { msg.textContent = "Not saved yet. Tap Save to Files again and pick Save to Files. If the menu comes up blank, tap Small backup, then Copy, and paste it into a note instead."; });
}
var shareBtn = btn("Save to Files", shareNow, "primary"); shareBtn.hidden = true;

var line = h("p", { "class": "hint bkline" });
function paintLine() { line.textContent = ago() + "."; }
var saveBtn = btn("Save full backup", function () { saveFlow(true); }, "primary"), smallBtn = btn("Small backup", function () { saveFlow(false); });
(function () {
  var old = det.querySelector("p.hint");
  if (old) old.textContent = "Everything lives on this phone only. Save a backup file every couple of weeks and keep it in Files or iCloud. To restore it, tap Import file and pick your backup file. If you kept the backup as text, use Import by pasting text. A full backup includes your photos and pattern files. A small backup leaves them out.";
  det.insertBefore(h("div", { "class": "row sp" }, [saveBtn, shareBtn, smallBtn]), det.querySelector("p.hint").nextSibling);
  det.insertBefore(line, det.querySelector(".row.sp").nextSibling);
  paintLine();
})();

/* A quiet nudge on the home screen when the backup is old */
var note = h("div", { "class": "bknote", hidden: "" });
note.appendChild(h("span", { "class": "bkt" }));
note.appendChild(btn("Save backup", function () { det.open = true; det.scrollIntoView({ block: "center" }); saveFlow(true); }));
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

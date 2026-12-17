"use strict";
/* Keep the screen on while knitting, and a gauge calculator. */
(function () {

/* ---------- keep the screen awake on the project screen ---------- */
var KEY = "pg_wake", lock = null, want = false;
try { want = localStorage.getItem(KEY) === "1"; } catch (e) {}
var able = !!(navigator.wakeLock && navigator.wakeLock.request);
function onProj() { return !$("proj").hidden; }
function grab() {
  if (!able || !want || !onProj() || lock || document.visibilityState !== "visible") return;
  navigator.wakeLock.request("screen").then(function (l) {
    lock = l; l.addEventListener("release", function () { lock = null; });
  }, function () { lock = null; });
}
function drop() { if (lock) { try { lock.release(); } catch (e) {} lock = null; } }
if (able) {
  var box = h("input", { type: "checkbox", on: { change: function () {
    want = box.checked; try { localStorage.setItem(KEY, want ? "1" : "0"); } catch (e) {}
    if (want) grab(); else drop();
  } } });
  box.checked = want;
  $("homeBtn").parentNode.appendChild(h("label", { "class": "chk wakechk" }, [box, h("span", { text: "Keep screen on" })]));
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") grab(); else drop(); });
  $("homeBtn").addEventListener("click", drop);
  var baseOpen12 = openProject;
  openProject = function () { var r = baseOpen12.apply(this, arguments); grab(); return r; };
}

/* ---------- gauge calculator ---------- */
function gauge(pg, mg, ps) {
  if (!(pg > 0) || !(mg > 0)) return ["", "", "Type the pattern's gauge and your own to see what to cast on."];
  var verdict = mg === pg ? "Your gauge matches the pattern."
    : mg > pg ? "You knit tighter: " + mg + " sts where the pattern has " + pg + "."
      : "You knit looser: " + mg + " sts where the pattern has " + pg + ".";
  var advice = mg === pg ? "Knit it as written."
    : mg > pg ? "One needle size up should bring you closer." : "One needle size down should bring you closer.";
  if (!(ps > 0)) return ["", "", verdict + " " + advice];
  var n = Math.round(ps * mg / pg);
  return ["Cast on " + n + (n === 1 ? " stitch" : " stitches"),
    n === ps ? "same as the pattern says" : "that comes out the same width", verdict + " " + advice];
}
(function () {
  var a = input("number", "20"), b = input("number", "22"), c = input("number", "60");
  a.style.width = b.style.width = c.style.width = "100%";
  var field = function (label, el) { return h("div", { "class": "gfield" }, [h("span", { "class": "hint", text: label }), el]); };
  var ans = h("div", { "class": "card cont gcard", hidden: "" }, [
    h("div", { "class": "lbl", text: "Your answer" }), h("div", { "class": "cnm" }), h("div", { "class": "scr" })]);
  var note = h("p", { "class": "hint", role: "status" });
  function run() {
    var r = gauge(+a.value, +b.value, +c.value);
    ans.hidden = !r[0];
    ans.querySelector(".cnm").textContent = r[0];
    ans.querySelector(".scr").textContent = r[1];
    ans.querySelector(".scr").hidden = !r[1];
    note.textContent = r[2];
  }
  [a, b, c].forEach(function (i) { i.addEventListener("input", run); });
  panes.calc.appendChild(h("div", { "class": "card" }, [h("h2", { text: "Gauge" }),
    h("p", { "class": "hint", text: "Knit a swatch, measure it, and this works out what to cast on so your piece comes out the right size." }),
    field("The pattern's gauge: stitches over 10 cm (4 in)", a),
    field("Your gauge: stitches over the same", b),
    field("Stitches the pattern casts on", c), note]));
  panes.calc.appendChild(ans);
  run();
})();
})();

"use strict";
/* Add a finished photo straight from the archive card. */
(function () {
var baseArch13 = paintArchive;
paintArchive = function () {
  baseArch13();
  var list = projects.filter(isArch).sort(function (a, b) { return X(b).archived - X(a).archived; });
  var cards = panes.archive.querySelectorAll(".aitem");
  list.forEach(function (p, i) {
    var c = cards[i]; if (!c) return;
    var x = X(p);
    if (x.finPic || c.querySelector(".addfin")) return;
    var pick = h("input", { type: "file", accept: "image/*", on: { change: function () {
      var f = pick.files[0]; if (!f) return;
      shrinkTo(f, 1400).then(function (blob) {
        if (!blob) return;
        filePut({ id: finId(p), blob: blob }).then(function () {
          x.finPic = finId(p);
          dbPut(p).then(function () { flashSaved(true); paintArchive(); }, function () { flashSaved(false); });
        }, function () { flashSaved(false); });
      });
    } } });
    var row = h("div", { "class": "row addfin" }, [h("label", { "class": "btn2 primary" }, ["Add a finished photo", pick])]);
    var arow = c.querySelector(".arow");
    if (arow) c.insertBefore(row, arow); else c.appendChild(row);
  });
};
try { if (tab === "archive") paintArchive(); } catch (e) {}
})();

"use strict";
/* A project that is finished shows its picture fully colored, not part way. */
(function () {
function allDone(p) {
  try { return isFinished(p) || statusOf(p) === "Done" || isArch(p); } catch (e) { return false; }
}
var baseSvg14 = progressSvg;
progressSvg = function (p) {
  var x = X(p);
  if (!p || !allDone(p) || x.full) return baseSvg14(p);
  x.full = true;
  try { return baseSvg14(p); } finally { delete x.full; }
};
var baseDraw14 = drawPrep;
drawPrep = function (p, d, canvas) {
  var x = X(p);
  if (!p || !allDone(p) || x.full) return baseDraw14(p, d, canvas);
  x.full = true;
  try { return baseDraw14(p, d, canvas); } finally { delete x.full; }
};
})();

"use strict";
/* Home screen laid out exactly like the approved mock-up */
(function () {
var baseRender9 = renderHome, basePaint9 = paintHome;
var heroEl = document.querySelector("#home .hero");
function dateText() { return new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).replace(",", ""); }
if (heroEl) {
  heroEl.className = "hero2"; heroEl.textContent = "";
  heroEl.appendChild(h("div", { "class": "hdr" }, [h("span", { text: "PurlGurl" }), h("span", { text: dateText() })]));
  heroEl.appendChild(h("div", { "class": "plaid" }, [h("div", { "class": "hibox" }, [h("div", { "class": "hiin" }, [
    h("span", { "class": "hi", text: "Hi " + NAME }), h("span", { "class": "hs", text: "what are we knitting today?" })])])]));
}
paintHome = function () {
  basePaint9();
  var w = totals(7), s = streak();
  tiles.textContent = "";
  [[String(s), "Day streak"], [dur(w.ms), "This week"], [String(w.rows), "Rows"]].forEach(function (t) {
    tiles.appendChild(h("div", { "class": "tile" }, [h("b", { text: t[0] }), h("span", { text: t[1] })]));
  });
  var c = tabs.querySelector('[data-t="calc"]'); if (c) c.textContent = "Calc";
};
var head = null;
function fixHead() {
  if (head) return;
  var vb = $("plist").previousElementSibling; if (!vb) return;
  head = h("div", { "class": "phead" }, [h("h2", { text: "Projects" })]);
  vb.parentNode.insertBefore(head, vb); head.appendChild(vb);
}
function fixCont() {
  var open = projects.filter(function (p) { var s = statusOf(p); return !isArch(p) && s !== "Done" && s !== "Frogged"; });
  var last = function (p) { return p.updated || p.created || 0; };
  open.sort(function (a, b) { return last(b) - last(a); });
  var cur = open.filter(function (p) { return statusOf(p) !== "On hold"; })[0] || open[0];
  cont.textContent = ""; if (!cur) return;
  var pi = pInfo(cur); if (!cur.rows) expand(cur);
  var idx = cur.progress.idx, done = idx >= pi.total, r = cur.rows[Math.min(idx, pi.total - 1)];
  var sec = cur.data.sections[r.si].name.toLowerCase() + ", " + r.side + " row";
  var bar = h("div", { "class": "pbar" }, [h("i")]); bar.firstChild.style.width = pi.pct + "%";
  cont.appendChild(h("div", { "class": "card cont" }, [
    h("div", { "class": "lbl", text: "On the hook" }),
    h("div", { "class": "cnm", text: cur.name }), bar,
    h("div", { "class": "rl" }, [h("span", { text: done ? "All rows worked" : "Row " + (idx + 1) + " of " + pi.total }), h("span", { text: pi.pct + "%" })]),
    h("div", { "class": "scr", text: done ? "all done" : sec }),
    h("button", { type: "button", "class": "bigbtn", on: { click: function () { openProject(cur.id); } } }, [h("b", { text: "Continue knitting" })])]));
}
function fixRow() {
  var row = document.querySelector("#home .pane > .row"); if (!row || row.getAttribute("data-f")) return;
  var imp = row.querySelector("label"), nw = $("newToggle"); if (!imp || !nw) return;
  row.setAttribute("data-f", "1");
  imp.firstChild.nodeValue = "Import file"; imp.className = "btn2 out";
  nw.textContent = "New project"; nw.className = "btn2 primary";
  row.insertBefore(nw, imp);
}
renderHome = function () { baseRender9(); fixHead(); fixCont(); fixRow(); };
})();

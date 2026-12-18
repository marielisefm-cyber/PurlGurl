"use strict";
/* Pattern files: upload a PDF or photo into the library, open it again later. Files stay on this phone. */
(function () {
var basePat10 = paintPatterns;
function fid(pt) { return "patfile:" + pt.id; }
function openFile(pt) {
  fileGet(fid(pt)).then(function (rec) {
    if (!rec || !rec.blob) { alert("That file is not on this phone."); return; }
    var url = URL.createObjectURL(rec.blob);
    var w = window.open(url, "_blank");
    if (!w) location.href = url;
    setTimeout(function () { URL.revokeObjectURL(url); }, 120000);
  });
}
function attach(pt, f) {
  if (f.size > 40 * 1024 * 1024) { alert("That file is over 40 MB. Pick a smaller one."); return Promise.resolve(false); }
  return filePut({ id: fid(pt), blob: f, name: f.name, type: f.type }).then(function () { pt.file = f.name.slice(0, 120); pt.fileType = f.type || ""; return saveLib().then(function () { return true; }); });
}
paintPatterns = function (el) {
  basePat10(el);
  var sorted = lib.pats.slice().sort(function (a, b) { return (b.fav ? 1 : 0) - (a.fav ? 1 : 0); });
  var cards = Array.prototype.slice.call(el.querySelectorAll(":scope > .card")).slice(0, sorted.length);
  cards.forEach(function (c, i) {
    var pt = sorted[i]; if (!pt) return;
    c.classList.add("patcard");
    var pick = h("input", { type: "file", accept: "application/pdf,image/*", on: { change: function () {
      var f = pick.files[0]; if (!f) return; attach(pt, f).then(function () { paintYarn(); });
    } } });
    var row = h("div", { "class": "row sp patfile" }, []);
    if (pt.file) {
      row.appendChild(btn("Open pattern file", function () { openFile(pt); }, "primary"));
      row.appendChild(h("label", { "class": "btn2" }, ["Replace", pick]));
      row.appendChild(h("span", { "class": "hint", text: pt.file }));
    } else {
      row.appendChild(h("label", { "class": "btn2" }, ["Add pattern file", pick]));
    }
    c.appendChild(row);
  });
  /* upload first: pick the file, the name comes from the file */
  var up = h("input", { type: "file", accept: "application/pdf,image/*", multiple: "", on: { change: function () {
    var fs = Array.prototype.slice.call(up.files || []); if (!fs.length) return;
    fs.reduce(function (pr, f) {
      return pr.then(function () {
        var nm = f.name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Pattern";
        var pt = { id: uid(), name: nm, designer: "", weight: "", needle: "", yd: 0, where: "", fav: false, rating: 0 };
        lib.pats.push(pt); return attach(pt, f);
      });
    }, Promise.resolve()).then(function () { paintYarn(); });
  } } });
  var add = h("div", { "class": "card upl" }, [h("h2", { text: "Upload a pattern" }),
    h("p", { "class": "hint", text: "Pick a PDF or a photo of your pattern. It is saved on this phone and shows up in your library, ready to open." }),
    h("label", { "class": "btn2 primary" }, ["Choose pattern file", up])]);
  var form = Array.prototype.slice.call(el.querySelectorAll(":scope > .card")).filter(function (c) { var t = c.querySelector("h2"); return t && t.textContent === "Add a pattern"; })[0];
  if (form) el.insertBefore(add, form); else el.appendChild(add);
};

/* every tab except Projects: slim plaid ribbon and a page title, like the mock-ups */
var basePaint10 = paintHome;
var TT = { archive: ["Archive", "Finished projects you keep. Tap a card to open it."], yarn: ["Stash", ""], recaps: ["Recaps", ""], calc: ["Calc", ""] };
var titleEl = h("div", { "class": "ptitle" }, [h("span", { "class": "pt1" }), h("span", { "class": "pt2" })]);
var heroNode = document.querySelector("#home .hero2");
if (heroNode) heroNode.parentNode.insertBefore(titleEl, heroNode.nextSibling);
paintHome = function () {
  basePaint10();
  var sub = tab !== "projects"; home.classList.toggle("subtab", sub); home.setAttribute("data-tab", tab);
  var t = TT[tab] || ["", ""]; titleEl.querySelector(".pt1").textContent = t[0]; titleEl.querySelector(".pt2").textContent = t[1];
  titleEl.hidden = !sub;
};

/* Archive cards: add an Open button next to Move back, like the mock-up */
var baseArch10 = paintArchive;
paintArchive = function () {
  baseArch10();
  Array.prototype.forEach.call(panes.archive.querySelectorAll(".aitem"), function (c) {
    if (c.querySelector(".aopenbtn")) return;
    var open = c.querySelector(".aopen"), back = c.querySelector(".btn2"); if (!open || !back) return;
    var row = h("div", { "class": "arow" }, []);
    var ob = btn("Open", function () { open.click(); }); ob.className += " aopenbtn";
    c.insertBefore(row, back); row.appendChild(ob); row.appendChild(back);
  });
};

/* More menu: show the project name under the heading, like the mock-up */
var moreSub = h("span", { "class": "msub" });
(function () { var sm = $("moreAll") && $("moreAll").querySelector("summary"); if (sm) sm.appendChild(moreSub); })();
var baseOpen10 = openProject;
openProject = function () {
  var r = baseOpen10.apply(this, arguments);
  try { moreSub.textContent = $("pName").textContent || ""; } catch (e) {}
  return r;
};

/* Finished card, like the mock-up: big photo panel, two plain buttons */
var baseFin10 = fillFin;
fillFin = function (box) {
  baseFin10(box);
  box.classList.add("fincard");
  var p = cur; if (!p) return;
  var x = X(p), hs = box.querySelectorAll("h2");
  if (!x.finPic && hs[1] && hs[1].nextElementSibling) {
    hs[1].nextElementSibling.appendChild(h("div", { "class": "finempty", text: "Your photo shows here" }));
  }
  var row = box.querySelector(".row.sp");
  if (row && x.finPic) {
    row.className = "row sp finbtns";
    Array.prototype.forEach.call(row.children, function (el) { el.classList.remove("primary"); el.classList.remove("danger"); });
  }
};

/* a pattern photo in the library becomes that project's picture */
function libImgFor(p) {
  if (!lib || !lib.pats || !p || !p.name) return null;
  var q = p.name.toLowerCase(), hit = null;
  lib.pats.forEach(function (pt) {
    if (hit || !pt.file || String(pt.fileType || "").indexOf("image/") !== 0) return;
    var n = String(pt.name || "").toLowerCase(); if (!n) return;
    if (q.indexOf(n) >= 0 || n.indexOf(q) >= 0) hit = "patfile:" + pt.id;
  });
  return hit;
}
var picBusy = false;
function autoPic() {
  if (!libLoaded || picBusy) return;
  var jobs = [];
  projects.forEach(function (p) {
    var x = X(p); if (x.pic) return;
    var id = libImgFor(p); if (!id || x.autoPic === id) return;
    x.autoPic = id;
    jobs.push(fileGet(id).then(function (rec) {
      if (!rec || !rec.blob) return false;
      return filePut({ id: picId(p), blob: rec.blob }).then(function () {
        x.pic = picId(p); x.picOn = true; delete x.picHue;
        try { delete PIC[p.id]; } catch (e) {}
        p._picUrl = null; return true;
      }, function () { return false; });
    }, function () { return false; }));
  });
  if (!jobs.length) return;
  picBusy = true;
  Promise.all(jobs).then(function (res) {
    picBusy = false;
    if (res.indexOf(true) < 0) return;
    saveSoon();
    try { paintColors(); } catch (e) {}
    if ($("proj").hidden) renderHome(); else { try { renderExtrasLive(); } catch (e) {} }
  }, function () { picBusy = false; });
}
var basePaintY10 = paintYarn;
paintYarn = function () { basePaintY10(); autoPic(); };
loadLib().then(function () { autoPic(); }, function () {});
})();

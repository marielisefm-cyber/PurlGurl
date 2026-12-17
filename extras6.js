"use strict";
/* Decluttered project screen: row notes, extra counters, repeat tracker, more tools, the timer and the color chart button are hidden. */
function hideEl(e) { if (e) e.style.setProperty("display", "none", "important"); }
[noteBox, counterBox, repBox].forEach(function (b) { if (b) hideEl(b.parentNode); });
hideEl($("moreTools"));
hideEl(typeof timerBtn !== "undefined" ? timerBtn : null);
Array.prototype.slice.call(openBox.children).forEach(function (b) { if (b.textContent.trim() === "Color chart") hideEl(b); });
hideEl(repRow); hideEl(reminder);
Array.prototype.slice.call(document.querySelectorAll("#proj details > summary")).forEach(function (s) { if (/^(History|Stitch key)$/.test(s.textContent.trim())) hideEl(s.parentNode); });
["bkOne", "bkOneText", "bkOneCopy", "bkOneMsg"].forEach(function (id) { hideEl($(id)); });

/* group what is left under More into three sections */
(function () {
  var body = $("moreAll").lastChild, by = {};
  Array.prototype.slice.call(document.querySelectorAll("#proj details > summary")).forEach(function (s) { by[s.textContent.trim()] = s.parentNode; });
  if (by["Lost your place? Jump to a row"]) by["Lost your place? Jump to a row"].firstElementChild.textContent = "Jump to a row";
  if (by["Status and finish-by date"]) by["Status and finish-by date"].firstElementChild.textContent = "Status and due date";
  function group(title, names) {
    var d = h("details", { "class": "grp" }, [h("summary", { text: title })]);
    names.forEach(function (n) { if (by[n]) d.appendChild(by[n]); });
    body.appendChild(d);
  }
  group("Picture, colors and photos", ["Colors and mock-up", "Project photos"]);
  group("Pattern", ["Change the pattern", "Lost your place? Jump to a row", "Pattern file"]);
  group("This project", ["Status and finish-by date", "Yarn for this project", "This project"]);
  var st = document.createElement("style"); st.textContent = ".grp > details { margin: 10px 0 0; box-shadow: none; }"; document.head.appendChild(st);
})();

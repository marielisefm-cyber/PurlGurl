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

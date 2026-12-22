"use strict";
/* The full backup: one ordinary .zip holding backup.json (the same text as the small backup) plus every photo and
   pattern file. Nothing is compressed, so photos are never all held in memory at once, and any computer can open it. */
var fullBackup = (function () {
var enc = new TextEncoder(), dec = new TextDecoder();

/* ---------- zip ---------- */
var CRC = (function () { var t = new Uint32Array(256), n, k, c; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { var c = 0xFFFFFFFF, i; for (i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipWriter() {
  var parts = [], central = [], offset = 0, count = 0, d = new Date();
  var time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, date = (d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate();
  /* the fields both kinds of header share: version, flags (utf-8 names), method 0, time, date, crc, sizes, name length */
  function common(v, at, crc, size, nameLen) {
    v.setUint16(at, 20, true); v.setUint16(at + 2, 0x800, true); v.setUint16(at + 6, time, true); v.setUint16(at + 8, date, true);
    v.setUint32(at + 10, crc, true); v.setUint32(at + 14, size, true); v.setUint32(at + 18, size, true); v.setUint16(at + 22, nameLen, true);
  }
  return {
    add: function (path, body, crc, size) {
      var name = enc.encode(path), l = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46));
      if (offset + size > 3.9e9 || count >= 65000) throw new Error("There is too much to fit in one backup file.");
      l.setUint32(0, 0x04034b50, true); common(l, 4, crc, size, name.length);
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); common(c, 6, crc, size, name.length); c.setUint32(42, offset, true);
      parts.push(l.buffer, name, body); central.push(c.buffer, name);
      offset += 30 + name.length + size; count++;
    },
    finish: function () {
      var size = central.reduce(function (a, p) { return a + p.byteLength; }, 0), e = new DataView(new ArrayBuffer(22));
      e.setUint32(0, 0x06054b50, true); e.setUint16(8, count, true); e.setUint16(10, count, true); e.setUint32(12, size, true); e.setUint32(16, offset, true);
      return new Blob(parts.concat(central, [e.buffer]), { type: "application/zip" });
    }
  };
}
function bytes(blob) { return blob.arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
function openZip(file) {
  var tailAt = Math.max(0, file.size - 65557);
  return bytes(file.slice(tailAt)).then(function (t) {
    var v = new DataView(t.buffer), i = t.length - 22;
    while (i >= 0 && v.getUint32(i, true) !== 0x06054b50) i--;
    if (i < 0) throw new Error("That zip file is damaged or incomplete.");
    var n = v.getUint16(i + 10, true), size = v.getUint32(i + 12, true), at = v.getUint32(i + 16, true);
    if (at + size > tailAt + i) throw new Error("That zip file is damaged or incomplete.");
    return bytes(file.slice(at, at + size)).then(function (c) {
      var cv = new DataView(c.buffer), map = Object.create(null), p = 0, k, len;
      for (k = 0; k < n; k++) {
        if (p + 46 > c.length || cv.getUint32(p, true) !== 0x02014b50) throw new Error("That zip file is damaged or incomplete.");
        len = cv.getUint16(p + 28, true);
        map[dec.decode(c.subarray(p + 46, p + 46 + len))] = { method: cv.getUint16(p + 10, true), crc: cv.getUint32(p + 16, true), size: cv.getUint32(p + 24, true), at: cv.getUint32(p + 42, true) };
        p += 46 + len + cv.getUint16(p + 30, true) + cv.getUint16(p + 32, true);
      }
      return map;
    });
  });
}
/* the bytes of one entry, or null if they are not exactly what was saved */
function readEntry(file, e) {
  if (!e || e.method !== 0) return Promise.resolve(null);
  return bytes(file.slice(e.at, e.at + 30)).then(function (h30) {
    if (h30.length < 30) return null;
    var v = new DataView(h30.buffer), from = e.at + 30 + v.getUint16(26, true) + v.getUint16(28, true);
    if (v.getUint32(0, true) !== 0x04034b50) return null;
    return bytes(file.slice(from, from + e.size)).then(function (b) { return b.length === e.size && crc32(b) === e.crc ? b : null; });
  });
}

/* ---------- saving ---------- */
var EXT = { "image/jpeg": "jpg", "image/png": "png", "image/gif": "gif", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif", "image/avif": "avif", "application/pdf": "pdf" };
/* only pictures and PDFs keep their type: these files are opened inside the app later */
function safeType(type, name) { return EXT[type] ? type : /\.pdf$/i.test(name || "") ? "application/pdf" : ""; }
function wanted() {
  var list = [];
  projects.forEach(function (p) {
    var x = X(p), add = function (k, id, label) { list.push({ k: k, p: p.id, id: id, label: p.name + " - " + label }); };
    add("pattern", p.id, "pattern");
    if (x.pic) { add("photo", p.id + ":photo", "original picture"); add("pic", picId(p), "picture"); }
    x.photos.forEach(function (id) { add("progress", id, "project photo"); });
    if (x.finPic) add("fin", finId(p), "finished photo");
  });
  lib.pats.forEach(function (pt) { if (pt.file) list.push({ k: "lib", p: pt.id, id: "patfile:" + pt.id, label: "Library - " + pt.name }); });
  return list;
}
/* text = the small backup. Gives back the zip, how many files are in it, and the names of any that could not be read. */
function build(text, progress) {
  var o = JSON.parse(text), zip = zipWriter(), all = wanted(), missed = [], files = [];
  return all.reduce(function (pr, w, i) {
    return pr.then(function () { progress(i + 1, all.length); return fileGet(w.id); }).then(function (rec) {
      if (!rec || !rec.blob) { if (w.k !== "pattern" && w.k !== "photo") missed.push(w.label); return; }
      return bytes(rec.blob).then(function (b) {
        var type = safeType(rec.blob.type || rec.type, rec.name), n = ("00" + (files.length + 1)).slice(-3);
        var path = "Photos and patterns/" + n + " " + w.label.replace(/[\\\/:*?"<>|\u0000-\u001f]+/g, " ").slice(0, 90).trim() + "." + (EXT[type] || "file");
        zip.add(path, rec.blob, crc32(b), b.length);
        files.push({ k: w.k, p: w.p, id: w.id, path: path, name: String(rec.name || "").slice(0, 120), type: type });
      });
    }).catch(function (e) { if (/too much to fit/.test(e && e.message)) throw e; missed.push(w.label); });
  }, Promise.resolve()).then(function () {
    o.files = files;
    var json = enc.encode(JSON.stringify(o));
    zip.add("backup.json", json, crc32(json), json.length);
    var blob = zip.finish();
    /* open it again before calling it a backup */
    return openZip(blob).then(function (map) {
      if (Object.keys(map).length !== files.length + 1) throw new Error("The backup came out incomplete, so it was not saved. Try again.");
      return readEntry(blob, map["backup.json"]);
    }).then(function (b) {
      if (!b) throw new Error("The backup came out incomplete, so it was not saved. Try again.");
      return { blob: blob, files: files.length, missed: missed };
    });
  });
}

/* ---------- restoring ---------- */
var busy = false;
function many(n) { return n + (n === 1 ? " photo or pattern file" : " photos and pattern files"); }
/* Puts one file back, only where the phone has none. The file goes in first and the project points to it second,
   so if this is interrupted, restoring the same backup again carries on. */
function place(e, sx, read) {
  var p = null, x, pt, id, link;
  if (e.k === "lib") {
    pt = lib.pats.filter(function (q) { return q.id === e.p; })[0];
    if (!pt || pt.file) return Promise.resolve(0);
    id = "patfile:" + pt.id;
    link = function (type) { pt.file = String(e.name || "Pattern").slice(0, 120); pt.fileType = type; return filePut(lib); };
  } else {
    p = projects.filter(function (q) { return q.id === e.p; })[0];
    if (!p) return Promise.resolve(0);
    x = X(p);
    if (e.k === "pattern") { id = p.id; link = function () {}; }
    else if (e.k === "photo") { if (x.pic) return Promise.resolve(0); id = p.id + ":photo"; link = function () {}; }
    else if (e.k === "pic") {
      if (x.pic) return Promise.resolve(0);
      id = picId(p);
      link = function () {
        x.pic = id; x.picOn = sx.picOn !== false;
        if (["lr", "rl", "tb", "bt"].indexOf(sx.picDir) >= 0) x.picDir = sx.picDir;
        if (typeof sx.picHue === "number" && isFinite(sx.picHue)) x.picHue = sx.picHue;
        if (sx.noTrace) x.noTrace = 1;
        if (sx.traced) x.traced = 1;
        delete PIC[p.id]; p._picUrl = null;
        return dbPutAsIs(p);
      };
    }
    else if (e.k === "fin") { if (x.finPic) return Promise.resolve(0); id = finId(p); link = function () { x.finPic = id; return dbPutAsIs(p); }; }
    else if (e.k === "progress") {
      id = String(e.id);
      if (id.indexOf(p.id + ":photo:") !== 0 || id.length > 80 || x.photos.indexOf(id) >= 0) return Promise.resolve(0);
      link = function () { x.photos.push(id); return dbPutAsIs(p); };
    }
    else return Promise.resolve(0);
  }
  return (e.k === "pattern" ? fileGet(id) : Promise.resolve(null)).then(function (have) {
    if (have && have.blob) return 0;
    return read().then(function (b) {
      if (!b) return -1;
      var type = safeType(e.type, e.name);
      /* _traced: this picture is already the finished drawing, so it must not be traced again */
      return filePut({ id: id, name: String(e.name || "").slice(0, 120), type: type, blob: new Blob([b], { type: type }), _traced: true }).then(function () { return link(type); }).then(function () { return 1; });
    });
  });
}
function restore(file) {
  var msg = $("impMsg"), put = 0, bad = 0, said = "";
  if (busy) return Promise.resolve();
  busy = true; msg.textContent = "Opening your backup\u2026";
  return openZip(file).then(function (map) {
    var main = map["backup.json"];
    if (!main || main.size > 64e6) throw new Error("That zip file is not a PurlGurl backup.");
    return readEntry(file, main).then(function (b) {
      var o = null, text = b ? dec.decode(b) : "";
      try { o = JSON.parse(text); } catch (e) {}
      if (!o || o.format !== "knit-backup" || !Array.isArray(o.projects)) throw new Error(main.method ? "That zip was unpacked and zipped again, so PurlGurl can't read it. Use the original backup file." : "That zip file is not a PurlGurl backup, or it is damaged.");
      var files = (Array.isArray(o.files) ? o.files : []).filter(function (e) { return e && typeof e === "object" && typeof e.path === "string"; });
      return importText(text).then(function () {
        if (!restoreBackup.ok) return;
        said = msg.textContent;
        return files.reduce(function (pr, e, i) {
          return pr.then(function () {
            msg.textContent = said + " Checking photos and files: " + (i + 1) + " of " + files.length + "\u2026";
            var src = o.projects.filter(function (q) { return q && q.id === e.p; })[0];
            return place(e, (src && src.x) || {}, function () { return readEntry(file, map[e.path]); });
          }).then(function (r) { if (r > 0) put++; else if (r < 0) bad++; });
        }, Promise.resolve()).then(function () {
          renderHome();
          msg.textContent = said + (put ? " Added " + many(put) + "." : "") + (bad ? " " + many(bad) + " in the backup " + (bad === 1 ? "is" : "are") + " damaged and could not be restored." : "");
        });
      });
    });
  }).catch(function (e) {
    if (said) { renderHome(); msg.textContent = said + " Then it stopped after adding " + many(put) + (e && e.name === "QuotaExceededError" ? ", because this phone is out of space. Free some up" : ". Close PurlGurl, open it again") + " and restore the same file again to carry on."; }
    else msg.textContent = (e && e.message) || "Could not open that backup.";
  }).then(function () { busy = false; });
}
return { build: build, restore: restore, isZip: function (f) { return /\.zip$/i.test(f.name || "") || /zip/i.test(f.type || ""); } };
})();

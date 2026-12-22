var V = "rowcounter-v44";
var ASSETS = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "cute.css", "plaid.png", "fullbackup.js", "extras.js", "extras2.js", "extras3.js", "extras4.js", "extras5.js", "extras6.js", "extras7.js", "extras8.js", "extras9.js", "extras10.js", "extras11.js", "extras12.js", "extras13.js", "extras14.js", "extras15.js", "knit.png", "corben-400.woff2", "corben-700.woff2", "reenie-beanie.woff2", "pdf.min.js", "pdf.worker.min.js"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(V).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req, { cache: "no-cache" }).then(function (res) {
      var copy = res.clone();
      caches.open(V).then(function (c) { c.put(req, copy); });
      return res;
    }).catch(function () { return caches.match(req).then(function (m) { return m || caches.match("index.html"); }); })
  );
});

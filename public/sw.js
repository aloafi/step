// Keeps on the device what never changes (code, pictures, recordings) and the last copy of each page visited, for a weak or missing connection.
const V = "1", FIXED = `fixed-${V}`, VOICE = `voice-${V}`, PAGES = `pages-${V}`, MAX = { [FIXED]: 260, [VOICE]: 400, [PAGES]: 80 };
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(PAGES).then((c) => c.add("/")).catch(() => {})); });
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => !(k in MAX)).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

const put = async (name, req, res) => {
  const c = await caches.open(name); await c.put(req, res);
  const ks = await c.keys(); if (ks.length > MAX[name]) await Promise.all(ks.slice(0, ks.length - MAX[name]).map((k) => c.delete(k)));
};
/** once here, always from here */
const first = (e, name) => e.respondWith(caches.open(name).then((c) => c.match(e.request)).then((hit) => hit || fetch(e.request).then((r) => { if (r.status === 200) e.waitUntil(put(name, e.request, r.clone())); return r; })));
/** the newest page when the network answers in time, the kept one when it does not */
const newest = (e, key) => {
  const live = fetch(e.request).then((r) => { if (r.status === 200 && !r.redirected) e.waitUntil(put(PAGES, key, r.clone())); return r; });
  e.respondWith((async () => {
    const kept = await caches.open(PAGES).then((c) => c.match(key));
    if (!kept) return live.catch(async (err) => { if (e.request.mode !== "navigate") throw err; return (await caches.match("/")) || Response.error(); });
    return Promise.race([live, new Promise((ok) => setTimeout(() => ok(kept), 3000))]).catch(() => kept);
  })());
};
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/admin") || e.request.headers.has("range")) return;
  if (u.pathname.startsWith("/api/say/")) return first(e, VOICE);
  if (u.pathname.startsWith("/api/")) return;
  if (/^\/(_next\/static|figures)\//.test(u.pathname)) return first(e, FIXED);
  // a page asks for itself in two ways: as a document, and as data when moving inside the site; the search part never changes what the server sends
  if (e.request.mode === "navigate") return newest(e, u.origin + u.pathname);
  if (e.request.headers.get("rsc") && !e.request.headers.get("next-router-prefetch") && !e.request.headers.get("next-router-segment-prefetch")) return newest(e, `${u.origin}${u.pathname}?rsc`);
});

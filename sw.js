// 離線快取：開過一次之後，沒有網路也打得開。資料庫連線不經過這裡。
const C = 'hym-cache-1';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.add(new Request('./', { cache: 'reload' })).catch(() => {}))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.urls) e.waitUntil(caches.open(C).then(async c => {
    for (const u of d.urls) { try { if (!(await c.match(u))) await c.add(u); } catch { /* 單一檔案失敗不影響其他 */ } }
    if (d.v) for (const k of await c.keys()) { const m = k.url.match(/[?&]v=(\d+)/); if (m && m[1] !== String(d.v)) await c.delete(k); } // 清掉舊版本
  }));
});
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET') return;
  const font = u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
  if (u.origin !== location.origin && !font) return; // 資料庫等其他連線：不攔
  if (u.pathname.endsWith('/sw.js')) return;
  if (q.mode === 'navigate') { // 頁面本身：有網路就拿最新的，3 秒沒回應或離線就用上次的
    e.respondWith((async () => { const c = await caches.open(C);
      try { const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 3000); const r = await fetch(q, { signal: ctl.signal, cache: 'no-cache' }); clearTimeout(t); if (r.ok) c.put('./', r.clone()); return r; }
      catch { return (await c.match('./')) || (await c.match(q, { ignoreSearch: true })) || Response.error(); } })());
    return;
  }
  e.respondWith((async () => { const c = await caches.open(C), hit = await c.match(q);
    if (hit) return hit;
    try { const r = await fetch(q); if (r.ok || r.type === 'opaque') c.put(q, r.clone()); return r; } catch { return (await c.match(q, { ignoreSearch: true })) || Response.error(); } })());
});

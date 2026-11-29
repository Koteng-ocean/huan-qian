// ────────────────────────────────────────────────────────────
//  資料同步層。
//  有設定 dbUrl → Firebase Realtime Database（REST + 即時串流），全員同一本帳。
//  沒設定      → 單機試用，資料只存在這支手機的瀏覽器。
//  寫入一律先落在本機（畫面立刻更新），再排隊送雲端；斷線時會留在待送匣，連上再補送。
// ────────────────────────────────────────────────────────────
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 容量滿或無痕模式 */ } },
};

function setPath(tree, path, value) {
  const keys = path.split('/').filter(Boolean);
  if (!keys.length) return value == null ? {} : value;
  let node = tree;
  for (let i = 0; i < keys.length - 1; i++) {
    if (node[keys[i]] == null || typeof node[keys[i]] !== 'object') node[keys[i]] = {};
    node = node[keys[i]];
  }
  const last = keys[keys.length - 1];
  if (value == null) delete node[last]; else node[last] = value;
  return tree;
}
const clone = o => JSON.parse(JSON.stringify(o || {}));

let seq = 0;
export const newId = () => Date.now().toString(36).padStart(9, '0') + (seq++ % 1296).toString(36).padStart(2, '0') + Math.random().toString(36).slice(2, 6);

// 手機裡的小資料庫（IndexedDB）：放還沒傳上去的照片、每天的自動備份
const idb = (() => {
  let p;
  const open = () => p || (p = new Promise((res, rej) => { try { const r = indexedDB.open('hym', 1); r.onupgradeneeded = () => { r.result.createObjectStore('blobs'); r.result.createObjectStore('snaps'); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }));
  const tx = (s, mode, fn) => open().then(db => new Promise((res, rej) => { const t = db.transaction(s, mode), q = fn(t.objectStore(s)); t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => rej(t.error); }));
  return { get: (s, k) => tx(s, 'readonly', o => o.get(k)), set: (s, k, v) => tx(s, 'readwrite', o => o.put(v, k)), del: (s, k) => tx(s, 'readwrite', o => o.delete(k)), keys: s => tx(s, 'readonly', o => o.getAllKeys()) };
})();

/** 用密碼換出帳本代號（密碼本身不存在程式或網站上） */
export async function bookKeyOf(pw) {
  const t = String(pw).replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/\s+/g, '');
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('hym-book|' + t));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 40);
}
/** 問雲端這個代號對不對。回傳 'ok' | 'bad' | 'offline' */
export async function checkBook(dbUrl, key) {
  try { const res = await fetch(`${dbUrl.replace(/\/+$/, '')}/trips/${key}/ok.json`, { cache: 'no-store' }); if (res.ok) return (await res.json()) === true ? 'ok' : 'bad'; return res.status === 401 || res.status === 403 || res.status === 404 ? 'bad' : 'offline'; } catch { return 'offline'; }
}

export function createStore({ dbUrl, tripId, bookKey, onChange }) {
  const cloud = !!dbUrl;
  const root = cloud ? `${dbUrl.replace(/\/+$/, '')}/trips/${encodeURIComponent(bookKey || tripId)}` : '';
  const ns = (bookKey || tripId) + ':';
  let blobBusy = false, blobLeft = 0, blobTimer = null;
  async function flushBlobs() { // 把離線時拍的照片補傳上去
    if (!cloud || blobBusy) return; blobBusy = true; let left = 0;
    try { for (const k of await idb.keys('blobs')) { if (!String(k).startsWith(ns)) continue; const r = await idb.get('blobs', k); if (!r || !r.pending) continue;
      let ok = false; try { const res = await fetch(`${root}/blobs/${String(k).slice(ns.length)}.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(r.v) }); ok = res.ok; } catch { /* 還是沒網路 */ }
      if (ok) await idb.set('blobs', k, { v: r.v, pending: false }); else left++; } } catch { /* ignore */ }
    blobBusy = false; const changed = left !== blobLeft; blobLeft = left;
    if (left && !blobTimer) blobTimer = setInterval(flushBlobs, 30000); if (!left && blobTimer) { clearInterval(blobTimer); blobTimer = null; }
    if (changed && onChange) onChange(api);
  }
  const base = root + '/main';   // 帳本資料（即時同步）
  const blobs = new Map();        // 圖片另外放在 /blobs，要看的時候才抓，不拖慢同步
  const kCache = `hym:${tripId}:${cloud ? 'cache3' : 'local'}`, kOut = `hym:${tripId}:outbox3`;

  let server = LS.get(kCache, {});          // 雲端（或本機）已確認的資料
  let outbox = cloud ? LS.get(kOut, []) : []; // 尚未送達雲端的寫入
  let view = {};
  let status = cloud ? 'connecting' : 'local';
  let es = null, pollTimer = null, flushing = false, retryTimer = null;
  let polledAt = 0;       // 上次輪詢成功的時間（串流被擋時靠它判斷有沒有連線）
  let rev = 0;            // 每次雲端資料有變就 +1，用來丟掉過期的輪詢結果
  let sent = [];          // 已送達、等串流回音的寫入（避免畫面閃回舊值）
  let error = '';         // 雲端拒絕寫入時的訊息
  let firstFail = 0;      // 待送匣第一次送不出去的時間
  const streamOpen = () => !!es && es.readyState === 1;
  const sameKeys = (a, b) => { const x = Object.keys(a).sort(), y = Object.keys(b).sort(); return x.length === y.length && x.every((k, i) => k === y[i]); };

  const rebuild = () => {
    view = clone(server);
    for (const job of [...sent, ...outbox]) for (const p of Object.keys(job.updates)) setPath(view, p, job.updates[p]);
    if (!view.entries) view.entries = {};
    if (!view.logs) view.logs = {};
    if (!view.meta) view.meta = {};
  };
  const emit = () => { rebuild(); onChange && onChange(api); };
  const setStatus = s => { if (status !== s) { status = s; onChange && onChange(api); } };

  async function flush() {
    if (!cloud || flushing) return;
    flushing = true;
    try {
      while (outbox.length) {
        const job = outbox[0];
        const res = await fetch(`${base}.json`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(job.updates) });
        if (!res.ok) { const e = new Error('HTTP ' + res.status); e.http = res.status; throw e; }
        outbox.shift(); error = ''; firstFail = 0;
        if (job.echoed) { /* 串流已經先把這筆送回來了 */ }
        else if (streamOpen()) {
          // 串流會把這筆寫入依「雲端真正的順序」送回來；在那之前先疊在畫面上
          sent.push(job);
          setTimeout(() => { const i = sent.indexOf(job); if (i >= 0) { sent.splice(i, 1); pollOnce(true); } }, 6000);
        } else { for (const p of Object.keys(job.updates)) setPath(server, p, job.updates[p]); rev++; }
        LS.set(kOut, outbox); LS.set(kCache, server);
        emit();
      }
    } catch (err) {
      if (!firstFail) firstFail = Date.now();
      error = err.http ? (err.http === 401 || err.http === 403 ? '雲端拒絕寫入（權限設定）' : `雲端回應錯誤 ${err.http}`) : '';
      clearTimeout(retryTimer); retryTimer = setTimeout(flush, 5000);
      onChange && onChange(api);
    } finally { flushing = false; }
  }

  function applyEvent(kind, payload) {
    if (!payload) return;
    const { path, data } = payload;
    if (kind === 'put') server = setPath(server, path, data);
    else if (data && typeof data === 'object') {
      for (const k of Object.keys(data)) setPath(server, `${path}/${k}`, data[k]);
      if (path === '/') { const i = sent.findIndex(j => sameKeys(j.updates, data)); if (i >= 0) sent.splice(i, 1); else if (flushing && outbox[0] && sameKeys(outbox[0].updates, data)) outbox[0].echoed = true; }
    }
    if (kind === 'put' && path === '/') sent = [];
    if (!server || typeof server !== 'object') server = {};
    rev++;
    LS.set(kCache, server);
    emit();
  }

  // force = 即使串流開著也抓一次（只用在回音逾時的保底）
  async function pollOnce(force) {
    if (streamOpen() && !force) return true;
    const at = rev;
    try {
      const res = await fetch(`${base}.json`);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const snap = (await res.json()) || {};
      if (at !== rev) return true;            // 抓的期間資料已經更新過，這份快照過期了
      server = snap; rev++; polledAt = Date.now(); if (status !== 'online') { status = 'online'; }
      LS.set(kCache, server); emit(); flush();
      return true;
    } catch { return false; }
  }

  function connect() {
    if (!cloud) return;
    try {
      es = new EventSource(`${base}.json`);
      es.addEventListener('open', () => { setStatus('online'); clearInterval(pollTimer); pollTimer = null; flush(); });
      es.addEventListener('put', ev => { setStatus('online'); applyEvent('put', JSON.parse(ev.data)); });
      es.addEventListener('patch', ev => applyEvent('patch', JSON.parse(ev.data)));
      es.addEventListener('error', () => {
        if (Date.now() - polledAt > 25000) setStatus('offline');
        // 串流不通時改成每 10 秒抓一次，串流會自己重連
        if (!pollTimer) pollTimer = setInterval(async () => { if (await pollOnce(true) && es && es.readyState === 2) { es.close(); connect(); } }, 10000);
      });
    } catch { setStatus('offline'); pollTimer = setInterval(() => pollOnce(true), 10000); }
  }

  const api = {
    get cloud() { return cloud; },
    get status() { return status; },
    get pending() { return outbox.length; },
    get error() { return error; },
    /** 有東西卡在待送匣超過 8 秒 */
    get stuck() { return outbox.length > 0 && firstFail > 0 && Date.now() - firstFail > 8000; },
    get meta() { return view.meta; },
    get entries() { return view.entries; },
    get logs() { return view.logs; },
    /** updates: { 'entries/ID': 物件, 'entries/ID/disputes/DID': 物件, 'logs/ID': 物件 }，null = 刪除 */
    write(updates) {
      if (cloud) { outbox.push({ id: newId(), updates }); LS.set(kOut, outbox); emit(); flush(); }
      else { for (const p of Object.keys(updates)) setPath(server, p, updates[p]); LS.set(kCache, server); emit(); }
    },
    /** 存一張圖片（data URL）。成功回傳 true */
    async putBlob(id, dataUrl) {
      blobs.set(id, dataUrl);
      if (!cloud) { try { localStorage.setItem(`hym:${tripId}:blob:${id}`, dataUrl); return true; } catch { return false; } }
      let saved = false; try { await idb.set('blobs', ns + id, { v: dataUrl, pending: true }); saved = true; } catch { /* 手機不給存 */ }
      let ok = false;
      try { const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000); const res = await fetch(`${root}/blobs/${id}.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dataUrl), signal: ctl.signal }); clearTimeout(t); ok = res.ok; } catch { /* 沒網路：先留在手機 */ }
      if (ok) { if (saved) idb.set('blobs', ns + id, { v: dataUrl, pending: false }).catch(() => {}); return true; }
      if (saved) { blobLeft++; if (!blobTimer) blobTimer = setInterval(flushBlobs, 30000); onChange && onChange(api); return true; }
      return false;
    },
    get blobPending() { return blobLeft; },
    /** 每天自動留一份備份在這支手機（保留最近 6 天） */
    async snapshot(day) { try { if (!Object.keys(server.entries || {}).length) return; await idb.set('snaps', ns + day, { day, at: Date.now(), data: server }); const ks = (await idb.keys('snaps')).filter(k => String(k).startsWith(ns)).sort(); for (const k of ks.slice(0, Math.max(0, ks.length - 6))) await idb.del('snaps', k); } catch { /* ignore */ } },
    async snaps() { try { const out = []; for (const k of (await idb.keys('snaps')).filter(k => String(k).startsWith(ns)).sort().reverse()) { const r = await idb.get('snaps', k); if (r) out.push({ day: r.day, at: r.at, n: Object.values(r.data.entries || {}).filter(e => !e.deleted).length, data: r.data }); } return out; } catch { return []; } },
    async getBlob(id) {
      if (blobs.has(id)) return blobs.get(id);
      let v = null;
      if (!cloud) { try { v = localStorage.getItem(`hym:${tripId}:blob:${id}`); } catch { /* ignore */ } }
      else { try { const r = await idb.get('blobs', ns + id); if (r && r.v) v = r.v; } catch { /* ignore */ }
        if (!v) try { const res = await fetch(`${root}/blobs/${id}.json`); if (res.ok) { v = await res.json(); if (typeof v === 'string') idb.set('blobs', ns + id, { v, pending: false }).catch(() => {}); } } catch { /* ignore */ } }
      if (typeof v === 'string' && v.startsWith('data:image/')) { blobs.set(id, v); return v; }
      return null;
    },
    wipeLocal() { server = {}; LS.set(kCache, server); emit(); },
  };

  rebuild();
  connect();
  if (cloud) {
    window.addEventListener('online', () => { flush(); flushBlobs(); if (!streamOpen()) pollOnce(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { flush(); flushBlobs(); if (!streamOpen()) pollOnce(); } });
    setTimeout(flushBlobs, 2500);
  }
  return api;
}

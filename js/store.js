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

export function createStore({ dbUrl, tripId, onChange }) {
  const cloud = !!dbUrl;
  const base = cloud ? `${dbUrl.replace(/\/+$/, '')}/trips/${encodeURIComponent(tripId)}` : '';
  const kCache = `hym:${tripId}:${cloud ? 'cache' : 'local'}`, kOut = `hym:${tripId}:outbox`;

  let server = LS.get(kCache, {});          // 雲端（或本機）已確認的資料
  let outbox = cloud ? LS.get(kOut, []) : []; // 尚未送達雲端的寫入
  let view = {};
  let status = cloud ? 'connecting' : 'local';
  let es = null, pollTimer = null, flushing = false, retryTimer = null;

  const rebuild = () => {
    view = clone(server);
    for (const job of outbox) for (const p of Object.keys(job.updates)) setPath(view, p, job.updates[p]);
    if (!view.entries) view.entries = {};
    if (!view.logs) view.logs = {};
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
        if (!res.ok) throw new Error('HTTP ' + res.status);
        for (const p of Object.keys(job.updates)) setPath(server, p, job.updates[p]);
        outbox.shift();
        LS.set(kOut, outbox); LS.set(kCache, server);
        emit();
      }
    } catch (err) {
      clearTimeout(retryTimer); retryTimer = setTimeout(flush, 5000);
    } finally { flushing = false; }
  }

  function applyEvent(kind, payload) {
    if (!payload) return;
    const { path, data } = payload;
    if (kind === 'put') server = setPath(server, path, data);
    else if (data && typeof data === 'object') {
      for (const k of Object.keys(data)) setPath(server, `${path}/${k}`, data[k]);
    }
    LS.set(kCache, server);
    emit();
  }

  async function pollOnce() {
    try {
      const res = await fetch(`${base}.json`);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      server = (await res.json()) || {};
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
        setStatus('offline');
        // 串流不通時改成每 10 秒抓一次，串流會自己重連
        if (!pollTimer) pollTimer = setInterval(async () => { if (await pollOnce() && es && es.readyState === 2) { es.close(); connect(); } }, 10000);
      });
    } catch { setStatus('offline'); pollTimer = setInterval(pollOnce, 10000); }
  }

  const api = {
    get cloud() { return cloud; },
    get status() { return status; },
    get pending() { return outbox.length; },
    get entries() { return view.entries; },
    get logs() { return view.logs; },
    /** updates: { 'entries/ID': 物件, 'entries/ID/disputes/DID': 物件, 'logs/ID': 物件 }，null = 刪除 */
    write(updates) {
      if (cloud) { outbox.push({ id: newId(), updates }); LS.set(kOut, outbox); emit(); flush(); }
      else { for (const p of Object.keys(updates)) setPath(server, p, updates[p]); LS.set(kCache, server); emit(); }
    },
    wipeLocal() { server = {}; LS.set(kCache, server); emit(); },
  };

  rebuild();
  connect();
  if (cloud) {
    window.addEventListener('online', () => { flush(); pollOnce(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { flush(); if (status !== 'online') pollOnce(); } });
  }
  return api;
}

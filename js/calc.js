// ────────────────────────────────────────────────────────────
//  計算核心（純函式，不碰畫面）。全部用「整數」計算，避免小數誤差。
//  內部統一單位：新台幣「分」(cents)。  正數 = 別人欠你；負數 = 你欠別人。
// ────────────────────────────────────────────────────────────

/** 把某幣別的整數金額換成台幣分 */
export function toCents(amount, cur, rate) {
  const n = Number(amount) || 0;
  return cur === 'JPY' ? Math.round(n * rate * 100) : Math.round(n * 100);
}
export const centsToTWD = c => c / 100;
export const centsToJPY = (c, rate) => c / 100 / rate;

/**
 * 最大餘數法：把整數 total 依 weights 比例分成整數，總和一定等於 total。
 * 同餘數時，排在前面的人先拿零頭。
 */
export function allocate(total, weights) {
  const n = weights.length;
  if (!n) return [];
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) { const out = new Array(n).fill(0); out[0] = total; return out; }
  const sign = total < 0 ? -1 : 1, T = Math.abs(total);
  const raw = weights.map(w => (T * w) / sum);
  const out = raw.map(Math.floor);
  let left = T - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; left > 0; k = (k + 1) % n, left--) out[order[k][1]]++;
  return out.map(v => v * sign);
}

/** 均分。ids 的順序決定誰吸收零頭（付款人排第一）。回傳 {id: 金額} */
export function splitEqual(total, ids) {
  const parts = allocate(total, ids.map(() => 1));
  return Object.fromEntries(ids.map((id, i) => [id, parts[i]]));
}

/**
 * 點餐明細。items: [{price, who:[ids]}]；taxPct 外加稅（0/8/10）。
 * 多人共吃一道就平分那一道。回傳 {total, shares, subtotal, unassigned}
 */
export function splitItems(items, taxPct = 0, order = []) {
  const raw = {};
  let subtotal = 0, unassigned = 0;
  for (const it of items) {
    const price = Math.round(Number(it.price) || 0);
    if (!price) continue;
    subtotal += price;
    const who = it.who || [];
    if (!who.length) { unassigned += price; continue; }
    for (const id of who) raw[id] = (raw[id] || 0) + price / who.length;
  }
  const total = Math.round(subtotal * (100 + taxPct) / 100);
  const ids = Object.keys(raw).sort((a, b) => {
    const ia = order.indexOf(a), ib = order.indexOf(b);
    return (ia < 0 ? 1e9 : ia) - (ib < 0 ? 1e9 : ib) || (a < b ? -1 : 1);
  });
  const parts = allocate(total, ids.map(id => raw[id]));
  return { total, subtotal, unassigned, shares: Object.fromEntries(ids.map((id, i) => [id, parts[i]])) };
}

/** 讀進來的資料整理成固定形狀（雲端資料庫會把空陣列吃掉） */
const arr = v => (Array.isArray(v) ? v.filter(x => x != null) : v && typeof v === 'object' ? Object.values(v) : []);
export function norm(e) {
  if (!e || typeof e !== 'object') return null;
  const o = { ...e };
  o.amount = Number(o.amount) || 0;
  o.currency = o.currency === 'TWD' ? 'TWD' : 'JPY';
  o.shares = o.shares && typeof o.shares === 'object' ? o.shares : {};
  o.people = arr(o.people);
  o.items = arr(o.items).map(it => ({ name: it.name || '', price: Number(it.price) || 0, who: arr(it.who) }));
  o.disputes = o.disputes && typeof o.disputes === 'object' ? o.disputes : {};
  return o;
}

/** 這筆帳實際由誰掏錢（公費支出 = 經手人從公費袋拿出來） */
export const payerOf = e => (e.fund ? e.handler : e.payer);

/**
 * 一筆紀錄對每個人餘額的影響（台幣分）。每一筆的 deltas 總和必為 0。
 * 回傳 { deltas, total, sharesC }
 */
export function effects(e, rate) {
  const deltas = {};
  const add = (id, c) => { if (id && c) deltas[id] = (deltas[id] || 0) + c; };
  let total = 0, sharesC = {};
  if (e.deleted) return { deltas, total, sharesC };
  if (e.type === 'expense') {
    total = toCents(e.amount, e.currency, rate);
    const ids = Object.keys(e.shares).filter(id => e.shares[id] > 0);
    const parts = allocate(total, ids.map(id => e.shares[id]));
    ids.forEach((id, i) => { sharesC[id] = parts[i]; });
    if (ids.length && payerOf(e)) {
      add(payerOf(e), total);
      ids.forEach(id => add(id, -sharesC[id]));
    }
  } else if (e.type === 'fundIn') {
    // 繳公費：繳的人 +，收的人（保管現金）−
    for (const id of Object.keys(e.shares)) {
      const c = toCents(e.shares[id], e.currency, rate);
      total += c; sharesC[id] = c;
      add(id, c); add(e.collector, -c);
    }
  } else if (e.type === 'transfer') {
    total = toCents(e.amount, e.currency, rate);
    add(e.from, total); add(e.to, -total);
  }
  for (const k of Object.keys(deltas)) if (!deltas[k]) delete deltas[k];
  return { deltas, total, sharesC };
}

/** 全體餘額與各種統計 */
export function summarize(entries, people, rate) {
  const ids = people.map(p => p.id);
  const z = () => Object.fromEntries(ids.map(id => [id, 0]));
  const S = {
    balance: z(), paid: z(), spent: z(), treat: z(), recorded: z(), disputes: z(),
    fundPaid: z(), fundUsed: z(), fundHeld: z(), personal: z(),
    spentByCat: Object.fromEntries(ids.map(id => [id, {}])),
    personalByCat: Object.fromEntries(ids.map(id => [id, {}])),
    fundIn: 0, fundOut: 0, groupTotal: 0, count: 0,
  };
  const bump = (o, id, c) => { if (id in o) o[id] += c; };
  for (const e of entries) {
    if (e.deleted) continue;
    if (e.type === 'personal') {
      const c = toCents(e.amount, e.currency, rate);
      bump(S.personal, e.owner, c);
      if (S.personalByCat[e.owner]) S.personalByCat[e.owner][e.cat] = (S.personalByCat[e.owner][e.cat] || 0) + c;
      continue;
    }
    const fx = effects(e, rate);
    for (const id of Object.keys(fx.deltas)) bump(S.balance, id, fx.deltas[id]);
    bump(S.recorded, e.by, 1);
    for (const d of Object.values(e.disputes || {})) bump(S.disputes, d.by, 1);
    S.count++;
    if (e.type === 'expense') {
      S.groupTotal += fx.total;
      for (const id of Object.keys(fx.sharesC)) {
        bump(S.spent, id, fx.sharesC[id]);
        if (S.spentByCat[id]) S.spentByCat[id][e.cat] = (S.spentByCat[id][e.cat] || 0) + fx.sharesC[id];
        if (e.fund) bump(S.fundUsed, id, fx.sharesC[id]);
      }
      if (e.fund) { S.fundOut += fx.total; bump(S.fundHeld, e.handler, -fx.total); }
      else bump(S.paid, e.payer, fx.total);
      if (e.treat) bump(S.treat, e.payer, fx.total);
    } else if (e.type === 'fundIn') {
      S.fundIn += fx.total;
      for (const id of Object.keys(fx.sharesC)) bump(S.fundPaid, id, fx.sharesC[id]);
      bump(S.fundHeld, e.collector, fx.total);
    }
  }
  return S;
}

/**
 * 大清算：把餘額（分）先整理成「整數元且總和為 0」，再用最少筆數配對。
 * 回傳 { rounded:{id:元}, transfers:[{from,to,amount}] }  amount 為台幣整數元
 */
export function settle(balanceCents) {
  const ids = Object.keys(balanceCents);
  const fl = ids.map(id => Math.floor(balanceCents[id] / 100));
  let need = -fl.reduce((a, b) => a + b, 0); // 還要補幾元才會總和為 0
  const order = ids.map((id, i) => [balanceCents[id] / 100 - fl[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; need > 0 && k < order.length; k++, need--) fl[order[k][1]]++;
  const rounded = Object.fromEntries(ids.map((id, i) => [id, fl[i]]));
  const cred = ids.filter(id => rounded[id] > 0).map(id => ({ id, v: rounded[id] })).sort((a, b) => b.v - a.v);
  const debt = ids.filter(id => rounded[id] < 0).map(id => ({ id, v: -rounded[id] })).sort((a, b) => b.v - a.v);
  const transfers = [];
  let i = 0, j = 0;
  while (i < debt.length && j < cred.length) {
    const amt = Math.min(debt[i].v, cred[j].v);
    if (amt > 0) transfers.push({ from: debt[i].id, to: cred[j].id, amount: amt });
    debt[i].v -= amt; cred[j].v -= amt;
    if (!debt[i].v) i++;
    if (!cred[j].v) j++;
  }
  return { rounded, transfers };
}

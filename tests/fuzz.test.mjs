// 隨機壓力測試：亂數產生各種帳，檢查「錢不會憑空出現或消失」的恆等式。 node tests/fuzz.test.mjs
import { effects, summarize, settle, allPairs, pairsOf, debts, norm, splitEqual, splitItems, toCents, claimsOf } from '../js/calc.js';
const RATE = 0.2068, people = Array.from({ length: 20 }, (_, i) => ({ id: 'p' + String(i + 1).padStart(2, '0') })), ids = people.map(p => p.id);
let seed = 20261129; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[ri(0, a.length - 1)];
const some = (min, max) => { const s = [...ids].sort(() => rnd() - 0.5).slice(0, ri(min, max)); return s; };
let fails = 0; const ok = (c, m, x) => { if (!c) { fails++; if (fails < 15) console.log('✗', m, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);

function mk() {
  const t = rnd(), cur = rnd() < 0.15 ? 'TWD' : 'JPY', amount = ri(1, rnd() < 0.2 ? 300000 : 9999), e = { id: 'e' + ri(1, 1e9), by: pick(ids), currency: cur, date: '2026-12-0' + ri(1, 6) };
  if (t < 0.5) { // 一般分帳
    const ppl = some(1, 9), payer = rnd() < 0.8 ? pick(ppl) : pick(ids), mode = rnd();
    let shares;
    if (mode < 0.5) shares = splitEqual(amount, [payer, ...ppl.filter(x => x !== payer)].filter(x => ppl.includes(x)));
    else if (mode < 0.75) { shares = {}; ppl.forEach(id => { shares[id] = ri(0, 5000); }); if (!sum(shares)) shares[ppl[0]] = amount; }
    else { const items = Array.from({ length: ri(1, 6) }, () => ({ price: ri(100, 3000), who: some(1, 4).filter(x => ppl.includes(x)) })); const r = splitItems(items, pick([0, 8, 10]), ppl); shares = r.shares; if (!Object.keys(shares).length) shares = { [ppl[0]]: 1 }; }
    Object.assign(e, { type: 'expense', amount, payer, shares, people: ppl });
    if (rnd() < 0.25) { e.paidFor = {}; Object.keys(shares).forEach(id => { e.paidFor[id] = rnd() < 0.5 ? id : pick(ppl); }); delete e.payer; }
    if (rnd() < 0.1) { e.treat = true; e.shares = { [payer]: amount }; e.payer = payer; delete e.paidFor; }
  } else if (t < 0.7) { // 公費請款
    const ppl = some(2, 20), cl = {}; some(1, 4).forEach(id => { cl[id] = ri(100, 9000); });
    const total = sum(cl), reimb = {}; Object.keys(cl).forEach(id => { if (rnd() < 0.5) reimb[id] = pick(ids); });
    Object.assign(e, { type: 'expense', fund: true, amount: total, claims: cl, reimb, shares: splitEqual(total, ppl), people: ppl });
  } else if (t < 0.8) { const ex = some(3, 20), each = ri(1000, 30000), sh = {}; ex.forEach(id => { if (rnd() < 0.7) sh[id] = each; }); Object.assign(e, { type: 'fundIn', collector: pick(ids), each, expect: ex, shares: sh, amount: each });
  } else if (t < 0.9) { const [a, b] = some(2, 2); Object.assign(e, { type: 'transfer', from: a, to: b, amount });
  } else if (t < 0.94) Object.assign(e, { type: 'personal', owner: pick(ids), amount });
  else if (t < 0.96) Object.assign(e, { type: 'todo', owner: pick(ids), text: 'x' });
  else if (t < 0.98) Object.assign(e, { type: 'draft', payer: pick(ids), amount });
  else Object.assign(e, pick([{ type: 'tax', owner: pick(ids), amount, st: 0 }, { type: 'tfc', owner: pick(ids), done: { pp: true } }]));
  if (rnd() < 0.05) e.deleted = true;
  return norm(JSON.parse(JSON.stringify(e))); // 模擬雲端來回
}

for (let round = 0; round < 400; round++) {
  const es = Array.from({ length: ri(1, 60) }, mk);
  const priv = Object.fromEntries(ids.map(id => [id, 0]));
  for (const e of es) {
    const fx = effects(e, RATE);
    ok(sum(fx.deltas) === 0, '單筆 deltas 總和不為 0', e);
    ok(Object.values(fx.deltas).every(v => Number.isInteger(v) && v % 100 === 0), '出現非整數圓', fx.deltas);
    if (e.type === 'expense' && !e.deleted) {
      ok(sum(fx.sharesC) === fx.total || !Object.keys(fx.sharesC).length, '分攤加總 ≠ 總額', e);
      ok(fx.total === toCents(e.amount, e.currency, RATE), '總額換算不一致');
      if (!e.fund) { ok(sum(fx.paidC) === fx.total, '付款加總 ≠ 總額', e); const dsum = {}; for (const d of debts(e, RATE)) { dsum[d.to] = (dsum[d.to] || 0) + d.cents; dsum[d.from] = (dsum[d.from] || 0) - d.cents; ok(d.cents > 0 && d.from !== d.to, '欠款方向/金額異常', d); } for (const id of ids) ok((dsum[id] || 0) === (fx.deltas[id] || 0), '單筆欠款 ≠ 餘額變化', { e, id }); }
      else ok(sum(fx.paidC) === fx.total && sum(fx.dueC) + Object.values(fx.reimbC).reduce((a, r) => a + r.cents, 0) === fx.total, '公費請款加總 ≠ 總額', e);
    }
    if (!e.deleted && (e.type === 'transfer' || (e.type === 'expense' && !e.fund))) for (const id of Object.keys(fx.deltas)) priv[id] += fx.deltas[id];
    if (['todo', 'draft', 'tax', 'tfc', 'personal'].includes(e.type) || e.deleted) ok(!Object.keys(fx.deltas).length, '不該影響餘額的類型動到了餘額', e);
  }
  const S = summarize(es, people, RATE);
  ok(sum(S.balance) === 0, '全團餘額總和不為 0');
  // 私帳：兩兩淨額 = 每個人的私帳餘額
  const pn = Object.fromEntries(ids.map(id => [id, 0]));
  for (const p of allPairs(es, RATE)) { pn[p.to] += p.cents; pn[p.from] -= p.cents; ok(p.cents > 0, '兩兩淨額應為正'); }
  for (const id of ids) { ok(pn[id] === priv[id], '兩兩淨額 ≠ 私帳餘額', { id }); ok(sum(pairsOf(es, id, RATE)) === priv[id], 'pairsOf ≠ 私帳餘額', { id }); }
  // 公費：總餘額 = 私帳 + 繳的 − 用的 + 還沒領的請款 − 手上保管的
  for (const id of ids) ok(S.balance[id] === priv[id] + S.fundPaid[id] - S.fundUsed[id] + S.fundDue[id] - S.fundHeld[id], '公費恆等式不成立', { id });
  ok(sum(S.fundPaid) === S.fundIn && sum(S.fundUsed) === S.fundOut, '公費收/支加總不一致');
  ok(sum(S.fundHeld) - sum(S.fundDue) === S.fundIn - S.fundOut, '保管現金 − 待發款 ≠ 公費池餘額');
  // 大清算：照清單轉完，每個人都歸零
  const { rounded, transfers } = settle(S.balance), after = { ...rounded };
  for (const t of transfers) { ok(t.amount > 0 && Number.isInteger(t.amount) && t.from !== t.to, '清算轉帳異常', t); after[t.from] += t.amount; after[t.to] -= t.amount; }
  ok(Object.values(after).every(v => v === 0), '清算後有人沒歸零'); ok(transfers.length <= 19, '清算筆數超過 n−1');
  for (const id of ids) ok(rounded[id] * 100 === S.balance[id], '清算四捨五入改變了餘額', { id });
  // 順序無關：打亂紀錄順序，結果一樣
  const S2 = summarize([...es].reverse(), people, RATE); ok(JSON.stringify(S2.balance) === JSON.stringify(S.balance), '結果跟紀錄順序有關');
}
console.log(fails ? `✗ ${fails} 項失敗` : '隨機壓力測試 400 輪全部通過');
process.exit(fails ? 1 : 0);

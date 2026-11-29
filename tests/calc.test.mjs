import assert from 'node:assert/strict';
import { toCents, allocate, splitEqual, splitItems, effects, summarize, settle, norm } from '../js/calc.js';
const R = 0.2068;
const P = Array.from({ length: 20 }, (_, i) => ({ id: 'p' + String(i + 1).padStart(2, '0') }));
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
let n = 0; const t = (name, fn) => { fn(); n++; console.log('✓', name); };

t('換算：¥1000 = NT$206.80', () => { assert.equal(toCents(1000, 'JPY', R), 20680); assert.equal(toCents(350, 'TWD', R), 35000); });
t('均分零頭：¥1000 三人 = 334/333/333，付款人吸收零頭', () => {
  assert.deepEqual(splitEqual(1000, ['a', 'b', 'c']), { a: 334, b: 333, c: 333 });
  assert.equal(sum(splitEqual(9999, P.map(p => p.id))), 9999);
});
t('allocate 任何情況總和不變', () => {
  for (let k = 0; k < 3000; k++) {
    const T = Math.floor(Math.random() * 1e6), w = Array.from({ length: 1 + Math.floor(Math.random() * 20) }, () => Math.random() * 100);
    const out = allocate(T, w); assert.equal(out.reduce((a, b) => a + b, 0), T); assert.ok(out.every(v => v >= 0));
  }
});
t('點餐明細：共吃平分＋外加 10% 稅', () => {
  const r = splitItems([{ price: 980, who: ['a'] }, { price: 1200, who: ['b'] }, { price: 600, who: ['a', 'b', 'c'] }], 10, ['a', 'b', 'c']);
  assert.equal(r.subtotal, 2780); assert.equal(r.total, 3058); assert.equal(sum(r.shares), 3058);
  assert.deepEqual(r.shares, { a: 1298, b: 1540, c: 220 });
});
t('點餐明細：沒人認領的品項會被抓出來', () => {
  assert.equal(splitItems([{ price: 500, who: [] }, { price: 300, who: ['a'] }]).unassigned, 500);
});
const ex = (o) => norm({ type: 'expense', currency: 'JPY', cat: 'food', by: 'p01', ...o });
t('一般支出：A 先付 ¥3000 三人均分', () => {
  const e = ex({ amount: 3000, payer: 'p01', shares: splitEqual(3000, ['p01', 'p02', 'p03']) });
  const fx = effects(e, R);
  assert.equal(fx.total, 62040); assert.deepEqual(fx.deltas, { p01: 41360, p02: -20680, p03: -20680 }); assert.equal(sum(fx.deltas), 0);
});
t('請客：請客的人自己全吸收，沒有人欠錢', () => {
  const e = ex({ amount: 8000, payer: 'p01', treat: true, people: ['p01', 'p02', 'p03'], shares: { p01: 8000 } });
  assert.deepEqual(effects(e, R).deltas, {});
  const S = summarize([e], P, R); assert.equal(S.treat.p01, 165440); assert.equal(S.spent.p01, 165440); assert.equal(S.balance.p02, 0);
});
t('公費：三人各繳 ¥1000 給 C，公費付 ¥3000 晚餐 → 全員歸零', () => {
  const es = [
    norm({ type: 'fundIn', currency: 'JPY', collector: 'p03', shares: { p01: 1000, p02: 1000, p03: 1000 }, by: 'p03' }),
    ex({ amount: 3000, fund: true, handler: 'p03', shares: splitEqual(3000, ['p01', 'p02', 'p03']) }),
  ];
  const S = summarize(es, P, R);
  assert.equal(S.balance.p01, 0); assert.equal(S.balance.p02, 0); assert.equal(S.balance.p03, 0);
  assert.equal(S.fundIn, 62040); assert.equal(S.fundOut, 62040); assert.equal(S.fundHeld.p03, 0);
});
t('公費有剩：保管人欠大家剩下的錢', () => {
  const es = [
    norm({ type: 'fundIn', currency: 'TWD', collector: 'p01', shares: { p01: 1000, p02: 1000 }, by: 'p01' }),
    ex({ amount: 600, currency: 'TWD', fund: true, handler: 'p01', shares: { p01: 300, p02: 300 } }),
  ];
  const S = summarize(es, P, R);
  assert.equal(S.balance.p02, 70000); assert.equal(S.balance.p01, -70000); assert.equal(S.fundHeld.p01, 140000);
  assert.deepEqual(settle(S.balance).transfers, [{ from: 'p01', to: 'p02', amount: 700 }]);
});
t('轉帳／還款：A 給 B 500 → A +500、B −500', () => {
  const fx = effects(norm({ type: 'transfer', currency: 'TWD', amount: 500, from: 'p01', to: 'p02' }), R);
  assert.deepEqual(fx.deltas, { p01: 50000, p02: -50000 });
});
t('刪除與個人記帳不影響團體餘額', () => {
  const S = summarize([ex({ amount: 3000, payer: 'p01', shares: { p01: 1500, p02: 1500 }, deleted: true }),
    norm({ type: 'personal', owner: 'p02', amount: 990, currency: 'JPY', cat: 'shop' })], P, R);
  assert.equal(sum(S.balance), 0); assert.equal(S.balance.p01, 0); assert.equal(S.personal.p02, 20473);
});
t('亂數壓力測試：500 回合 × 60 筆，餘額總和永遠 0、清算後人人歸零', () => {
  const ids = P.map(p => p.id), pick = () => ids[Math.floor(Math.random() * 20)];
  for (let round = 0; round < 500; round++) {
    const es = [];
    for (let k = 0; k < 60; k++) {
      const cur = Math.random() < 0.7 ? 'JPY' : 'TWD', amt = 1 + Math.floor(Math.random() * 80000);
      const grp = ids.filter(() => Math.random() < 0.4); if (!grp.length) grp.push(pick());
      const r = Math.random();
      if (r < 0.5) es.push(ex({ amount: amt, currency: cur, payer: pick(), shares: splitEqual(amt, grp) }));
      else if (r < 0.65) { const it = grp.map(g => ({ price: 100 + Math.floor(Math.random() * 3000), who: [g, pick()] })); const s = splitItems(it, [0, 8, 10][k % 3]); es.push(ex({ amount: s.total, currency: cur, payer: pick(), shares: s.shares })); }
      else if (r < 0.75) es.push(ex({ amount: amt, currency: cur, fund: true, handler: pick(), shares: splitEqual(amt, grp) }));
      else if (r < 0.85) es.push(norm({ type: 'fundIn', currency: cur, collector: pick(), shares: Object.fromEntries(grp.map(g => [g, amt])) }));
      else if (r < 0.92) { const p = pick(); es.push(ex({ amount: amt, currency: cur, payer: p, treat: true, shares: { [p]: amt } })); }
      else es.push(norm({ type: 'transfer', currency: cur, amount: amt, from: pick(), to: pick() }));
    }
    for (const e of es) assert.equal(sum(effects(e, R).deltas), 0);
    const S = summarize(es, P, R);
    assert.equal(sum(S.balance), 0);
    const { rounded, transfers } = settle(S.balance);
    assert.equal(sum(rounded), 0);
    for (const id of ids) assert.ok(Math.abs(rounded[id] * 100 - S.balance[id]) < 100);
    assert.ok(transfers.length <= 19);
    const after = { ...rounded };
    for (const x of transfers) { assert.ok(x.amount > 0); after[x.from] += x.amount; after[x.to] -= x.amount; }
    assert.ok(ids.every(id => after[id] === 0));
  }
});
console.log(`\n全部 ${n} 項測試通過`);

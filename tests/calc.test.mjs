import assert from 'node:assert/strict';
import { toCents, allocate, splitEqual, splitItems, effects, summarize, settle, norm, debts, pairsOf, payersOf, allPairs, claimsOf } from '../js/calc.js';
const R = 0.2068;
const P = Array.from({ length: 20 }, (_, i) => ({ id: 'p' + String(i + 1).padStart(2, '0') }));
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
let n = 0; const t = (name, fn) => { fn(); n++; console.log('✓', name); };

t('換算：日幣不換算；NT$350 依匯率換成整數 ¥1,692', () => { assert.equal(toCents(1000, 'JPY', R), 100000); assert.equal(toCents(350, 'TWD', R), 169200); });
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
  assert.equal(fx.total, 300000); assert.deepEqual(fx.deltas, { p01: 200000, p02: -100000, p03: -100000 }); assert.equal(sum(fx.deltas), 0);
});
t('請客：請客的人自己全吸收，沒有人欠錢', () => {
  const e = ex({ amount: 8000, payer: 'p01', treat: true, people: ['p01', 'p02', 'p03'], shares: { p01: 8000 } });
  assert.deepEqual(effects(e, R).deltas, {});
  const S = summarize([e], P, R); assert.equal(S.treat.p01, 800000); assert.equal(S.spent.p01, 800000); assert.equal(S.balance.p02, 0);
});
t('公費：三人各繳 ¥1000 給 C，公費付 ¥3000 晚餐 → 全員歸零', () => {
  const es = [
    norm({ type: 'fundIn', currency: 'JPY', collector: 'p03', shares: { p01: 1000, p02: 1000, p03: 1000 }, by: 'p03' }),
    ex({ amount: 3000, fund: true, claims: { p03: 3000 }, reimb: { p03: 'p03' }, shares: splitEqual(3000, ['p01', 'p02', 'p03']) }),
  ];
  const S = summarize(es, P, R);
  assert.equal(S.balance.p01, 0); assert.equal(S.balance.p02, 0); assert.equal(S.balance.p03, 0);
  assert.equal(S.fundIn, 300000); assert.equal(S.fundOut, 300000); assert.equal(S.fundHeld.p03, 0);
});
t('全日幣的帳：餘額一定是整數圓，清算後不留零頭', () => {
  const es = [ex({ amount: 1000, payer: 'p01', shares: splitEqual(1000, ['p01', 'p02', 'p03']) }), ex({ amount: 777, payer: 'p02', shares: splitEqual(777, ['p01', 'p02']) })];
  const S = summarize(es, P, R); for (const id in S.balance) assert.ok(S.balance[id] % 100 === 0);
  const { rounded } = settle(S.balance); for (const id in rounded) assert.equal(rounded[id] * 100, S.balance[id]);
});
t('公費有剩：保管人欠大家剩下的錢', () => {
  const es = [
    norm({ type: 'fundIn', currency: 'TWD', collector: 'p01', shares: { p01: 1000, p02: 1000 }, by: 'p01' }),
    ex({ amount: 600, currency: 'TWD', fund: true, claims: { p01: 600 }, reimb: { p01: 'p01' }, shares: { p01: 300, p02: 300 } }),
  ];
  const S = summarize(es, P, R);
  const c1000 = toCents(1000, 'TWD', R), c600 = toCents(600, 'TWD', R);
  assert.equal(S.balance.p02, c1000 - Math.floor(c600 / 200) * 100); assert.equal(S.balance.p01, -S.balance.p02); assert.equal(S.fundHeld.p01, 2 * c1000 - c600);
  const tr = settle(S.balance).transfers; assert.equal(tr.length, 1); assert.equal(tr[0].from, 'p01'); assert.equal(tr[0].to, 'p02'); assert.ok(Math.abs(tr[0].amount * R - 700) < 1);
});
t('轉帳／還款：A 給 B 500 → A +500、B −500', () => {
  const fx = effects(norm({ type: 'transfer', currency: 'TWD', amount: 500, from: 'p01', to: 'p02' }), R);
  assert.deepEqual(fx.deltas, { p01: 241800, p02: -241800 });
});
t('刪除與個人記帳不影響團體餘額', () => {
  const S = summarize([ex({ amount: 3000, payer: 'p01', shares: { p01: 1500, p02: 1500 }, deleted: true }),
    norm({ type: 'personal', owner: 'p02', amount: 990, currency: 'JPY', cat: 'shop' })], P, R);
  assert.equal(sum(S.balance), 0); assert.equal(S.balance.p01, 0); assert.equal(S.personal.p02, 99000);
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
      else if (r < 0.75) { const a = pick(), b2 = pick(), h = Math.floor(amt / 3); es.push(ex({ amount: amt, currency: cur, fund: true, claims: a === b2 ? { [a]: amt } : { [a]: amt - h, [b2]: h }, reimb: Math.random() < 0.5 ? { [a]: pick() } : {}, shares: splitEqual(amt, grp) })); }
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
t('分開付：8 人吃飯各 ¥1000，A 幫 B、C、D 先出，其餘各付各的', () => {
  const ids = ['p01', 'p02', 'p03', 'p04', 'p05', 'p06', 'p07', 'p08'];
  const e = ex({ amount: 8000, shares: splitEqual(8000, ids), paidFor: { p01: 'p01', p02: 'p01', p03: 'p01', p04: 'p01' } });
  const fx = effects(e, R);
  assert.equal(sum(fx.deltas), 0); assert.equal(fx.paidC.p01, 400000); assert.equal(fx.paidC.p05, 100000);
  assert.deepEqual(fx.deltas, { p01: 300000, p02: -100000, p03: -100000, p04: -100000 });
  assert.deepEqual(debts(e, R).map(d => d.from + '>' + d.to + ':' + d.cents), ['p02>p01:100000', 'p03>p01:100000', 'p04>p01:100000']);
  assert.deepEqual(payersOf(e).sort(), ['p01', 'p05', 'p06', 'p07', 'p08']);
});
t('分開付：付錢的人自己沒吃（幫忙刷卡）', () => {
  const e = ex({ amount: 3000, shares: { p02: 1500, p03: 1500 }, paidFor: { p02: 'p09', p03: 'p03' } });
  assert.deepEqual(effects(e, R).deltas, { p09: 150000, p02: -150000 });
});
t('私帳配對：互相墊錢會抵銷，還款會沖掉', () => {
  const es = [ex({ amount: 2000, payer: 'p01', shares: { p01: 1000, p02: 1000 } }), ex({ amount: 600, payer: 'p02', shares: { p01: 300, p02: 300 } }),
    norm({ type: 'transfer', currency: 'JPY', amount: 200, from: 'p02', to: 'p01' })];
  assert.deepEqual(pairsOf(es, 'p01', R), { p02: 50000 }); assert.deepEqual(pairsOf(es, 'p02', R), { p01: -50000 });
  const S = summarize(es, P, R); assert.equal(S.balance.p01, 50000);
  assert.deepEqual(allPairs(es, R), [{ from: 'p02', to: 'p01', cents: 50000 }]);
});
t('亂數：分開付 300 回合，餘額＝私帳配對總和＋公費部位', () => {
  const ids = P.map(p => p.id), pick = () => ids[Math.floor(Math.random() * 20)];
  for (let round = 0; round < 300; round++) {
    const es = [];
    for (let k = 0; k < 40; k++) {
      const amt = 1 + Math.floor(Math.random() * 50000), grp = ids.filter(() => Math.random() < 0.4); if (!grp.length) grp.push(pick());
      const r = Math.random(), cur = r < 0.6 ? 'JPY' : 'TWD';
      if (r < 0.5) es.push(ex({ amount: amt, currency: cur, shares: splitEqual(amt, grp), paidFor: Object.fromEntries(grp.map(g => [g, Math.random() < 0.5 ? g : pick()])) }));
      else if (r < 0.7) es.push(ex({ amount: amt, currency: cur, payer: pick(), shares: splitEqual(amt, grp) }));
      else if (r < 0.8) { const a = pick(); es.push(ex({ amount: amt, currency: cur, fund: true, claims: { [a]: amt }, reimb: Math.random() < 0.5 ? { [a]: pick() } : {}, shares: splitEqual(amt, grp) })); }
      else if (r < 0.9) es.push(norm({ type: 'fundIn', currency: cur, collector: pick(), shares: Object.fromEntries(grp.map(g => [g, amt])) }));
      else es.push(norm({ type: 'transfer', currency: cur, amount: amt, from: pick(), to: pick() }));
    }
    const S = summarize(es, P, R); assert.equal(sum(S.balance), 0);
    for (const e of es) assert.equal(sum(effects(e, R).deltas), 0);
    for (const id of ids) assert.equal(S.balance[id], sum(pairsOf(es, id, R)) + S.fundPaid[id] - S.fundUsed[id] - S.fundHeld[id] + S.fundDue[id]);
  }
});
t('公費請款：郭彥均先墊 ¥6000 買菜，全員 3 人吃；陳昱保管公費，發款後歸零', () => {
  const fin = norm({ type: 'fundIn', currency: 'JPY', collector: 'p18', shares: { p01: 5000, p17: 5000, p18: 5000 }, by: 'p01' });
  const claim = ex({ amount: 6000, fund: true, claims: { p17: 6000 }, shares: splitEqual(6000, ['p01', 'p17', 'p18']) });
  let S = summarize([fin, claim], P, R);
  assert.equal(S.fundDue.p17, 600000); assert.equal(S.fundHeld.p18, 1500000); assert.equal(S.balance.p17, 500000 + 600000 - 200000); assert.equal(sum(S.balance), 0);
  S = summarize([fin, { ...claim, reimb: { p17: 'p18' } }], P, R);
  assert.equal(S.fundDue.p17, 0); assert.equal(S.fundHeld.p18, 900000); assert.equal(S.balance.p17, 300000); assert.equal(S.balance.p01, 300000); assert.equal(S.balance.p18, -600000);
  assert.equal(S.fundIn - S.fundOut, 900000);
});
t('公費請款：8 台計程車各自先墊不同金額，一筆搞定', () => {
  const cl = { p01: 2300, p02: 1980, p03: 2450, p04: 2100 }, tot = 8830, ids = P.slice(0, 16).map(p => p.id);
  const e = ex({ amount: tot, fund: true, claims: cl, reimb: { p01: 'p18', p03: 'p18' }, shares: splitEqual(tot, ids) });
  const fx = effects(e, R); assert.equal(sum(fx.deltas), 0); assert.deepEqual(fx.dueC, { p02: 198000, p04: 210000 }); assert.equal(fx.reimbC.p01.cents, 230000);
  assert.deepEqual(Object.keys(claimsOf(e)).sort(), ['p01', 'p02', 'p03', 'p04']);
});
t('任何帳本（含台幣輸入）餘額都是整數圓', () => {
  const es = [ex({ amount: 1000, currency: 'TWD', payer: 'p01', shares: splitEqual(1000, ['p01', 'p02', 'p03']) }), ex({ amount: 777, currency: 'TWD', fund: true, claims: { p02: 500, p03: 277 }, shares: splitEqual(777, ['p01', 'p02', 'p03', 'p04', 'p05', 'p06', 'p07']) }),
    norm({ type: 'fundIn', currency: 'TWD', collector: 'p04', shares: { p01: 333, p02: 333 } })];
  const S = summarize(es, P, R); assert.equal(sum(S.balance), 0); for (const id in S.balance) assert.ok(S.balance[id] % 100 === 0);
});
console.log(`\n全部 ${n} 項測試通過`);

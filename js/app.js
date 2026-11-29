// 你還願意還錢嗎？ — 出品 KTeystoneWorks · 設計 柯騰
import { html, render, useState, useEffect, useMemo, useRef } from './vendor/preact-htm.js?v=3';
import { CONFIG, CATS, CAT, STK } from './config.js?v=3';
import { createStore, newId } from './store.js?v=3';
import { avatarSVG } from './avatars.js?v=3';
import { toCents, splitEqual, splitItems, effects, summarize, settle, norm, payerOf } from './calc.js?v=3';

// ───────── 小工具 ─────────
const P = CONFIG.people, PM = Object.fromEntries(P.map(p => [p.id, p])), IDS = P.map(p => p.id), RATE = CONFIG.rate;
const nameOf = id => (id === 'fund' ? '公費' : PM[id] ? PM[id].name : '？');
const sym = c => (c === 'JPY' ? '¥' : 'NT$');
const fmt = n => Math.round(n).toLocaleString('en-US');
const orig = (amt, cur) => sym(cur) + fmt(amt);
const conv = (cents, cur) => (cur === 'JPY' ? cents / 100 / RATE : cents / 100);
const money = (cents, cur) => (cents < 0 ? '−' : '') + sym(cur) + fmt(Math.abs(conv(cents, cur)));
const other = c => (c === 'JPY' ? 'TWD' : 'JPY');
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const dayLabel = iso => { const [y, m, d] = (iso || today()).split('-').map(Number); return { md: `${m}/${d}`, w: '週' + '日一二三四五六'[new Date(y, m - 1, d).getDay()] }; };
const clock = ts => { const d = new Date(ts); return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const num = v => Number(String(v == null ? '' : v).replace(/[^\d]/g, '')) || 0;
const ordered = (ids, first) => { const s = new Set(ids); const out = IDS.filter(id => s.has(id)); return first && s.has(first) ? [first, ...out.filter(x => x !== first)] : out; };
const sumv = o => Object.values(o || {}).reduce((a, b) => a + (Number(b) || 0), 0);
const lsGet = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };
const entryAmount = e => (e.type === 'fundIn' ? sumv(e.shares) : e.amount);
const involved = e => new Set([e.payer, e.handler, e.collector, e.from, e.to, e.by, ...Object.keys(e.shares || {}), ...(e.people || [])].filter(Boolean));
const openDisputes = e => Object.values(e.disputes || {}).filter(d => d.status === 'open');

function meta(e) {
  const n = (e.people && e.people.length) || Object.keys(e.shares || {}).length;
  if (e.type === 'fundIn') return { icon: '👛', cls: 'fund', title: e.title || '收公費', sub: `${nameOf(e.collector)} 保管 · ${n} 人繳` };
  if (e.type === 'transfer') return { icon: '🤝', cls: 'tr', title: e.title || '轉帳', sub: `${nameOf(e.from)} → ${nameOf(e.to)}` };
  if (e.type === 'personal') return { icon: e.icon || (CAT[e.cat] || CAT.other).icon, cls: '', title: e.title, sub: (CAT[e.cat] || CAT.other).name };
  const icon = e.icon || (CAT[e.cat] || CAT.other).icon;
  if (e.treat) return { icon, cls: 'treat', title: e.title, sub: `🎁 ${nameOf(e.payer)} 請客 · ${n} 人` };
  if (e.fund) return { icon, cls: 'fund', title: e.title, sub: `公費支出 · ${n} 人分` };
  return { icon, cls: '', title: e.title, sub: `${nameOf(e.payer)} 先付 · ${n} 人分` };
}

// ───────── 圖示 ─────────
const I = {
  book: html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4.5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3z"/><path d="M5 16.500a3 3 0 0 1 3-3h11M9 8.500h6"/></svg>`,
  pouch: html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 8q-1.500-2 0-4h6q1.500 2 0 4M9 8C4 11.500 4.500 20 12 20s8-8.500 3-12zM9.500 8h5M12 11.500v5.500"/></svg>`,
  scale: html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v16M7 20h10M5 7.500h14M5 7.500 2.500 13.500a2.700 2.700 0 0 0 5 0zM19 7.500l-2.500 6a2.700 2.700 0 0 0 5 0z"/></svg>`,
  me: html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.500" r="3.800"/><path d="M4.500 20c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500"/></svg>`,
  bell: html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 10a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6zM10 19.500a2.200 2.200 0 0 0 4 0"/></svg>`,
  search: html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.500"/><path d="m16 16 4 4"/></svg>`,
  key: html`<svg viewBox="0 0 66 62"><path d="M9 4h48q5.500 0 4.400 5.200L52.500 53q-1 5-6 5h-27q-5 0-6-5L4.600 9.200Q3.500 4 9 4z" fill="#F59E0B"/><path d="M33 20v22M22 31h22" stroke="#FFF8E7" stroke-width="5" stroke-linecap="round"/></svg>`,
};
// 首頁主卡的拱：三塊拱石 ×2 ＋ 一塊拱心石（角度取自品牌書：27° / 25.5°）
const ARCH = (() => {
  const cx = 110, cy = 112, pt = (r, a) => { const t = (a * Math.PI) / 180; return `${(cx + r * Math.sin(t)).toFixed(1)} ${(cy - r * Math.cos(t)).toFixed(1)}`; };
  const stone = (a0, a1, R, r, fill) => `<path d="M${pt(R, a0)}A${R} ${R} 0 0 1 ${pt(R, a1)}L${pt(r, a1)}A${r} ${r} 0 0 0 ${pt(r, a0)}Z" fill="${fill}"/>`;
  let s = stone(-12.5, 12.5, 106, 62, '#F7C56B');
  for (const sg of [-1, 1]) for (let k = 0; k < 3; k++) { const a = 15 + k * 25.5, b = a + 23.5; s += sg > 0 ? stone(a, b, 98, 66, '#E6D7BA') : stone(-b, -a, 98, 66, '#E6D7BA'); }
  return `<svg viewBox="0 0 220 116" xmlns="http://www.w3.org/2000/svg">${s}</svg>`.replace(/(\d)\.(\d)00\b/g, '$1.$2');
})();

const Av = ({ id, size }) => html`<span class="av" style=${size ? `width:${size}px;height:${size}px` : ''} dangerouslySetInnerHTML=${{ __html: avatarSVG(id) }}></span>`;
const Who = ({ id }) => html`<span class="who"><${Av} id=${id} /><span>${nameOf(id)}</span></span>`;
const Avs = ({ ids, max = 6 }) => html`<span class="avs">${ids.slice(0, max).map(id => html`<${Av} id=${id} size=${24} key=${id} />`)}${ids.length > max && html`<span class="more">+${ids.length - max}</span>`}</span>`;

function Sheet({ title, onClose, children, footer, full, left = '關閉', right }) {
  useEffect(() => { const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = o; }; }, []);
  return html`<div class="veil" onClick=${e => e.target === e.currentTarget && onClose()}>
    <div class=${'sheet' + (full ? ' full' : '')} role="dialog" aria-label=${title}>
      <div class="sheet-h"><button onClick=${onClose}>${left}</button><h2>${title}</h2>${right || html`<button aria-hidden="true"></button>`}</div>
      <div class="sheet-b">${children}</div>
      ${footer && html`<div class="sheet-f">${footer}</div>`}
    </div></div>`;
}

function PeoplePicker({ sel, onToggle, amounts }) {
  const s = new Set(sel);
  return html`<div class="pgrid">${P.map(p => html`<button type="button" key=${p.id} class=${'pp' + (s.has(p.id) ? ' on' : '')} onClick=${() => onToggle(p.id)} aria-pressed=${s.has(p.id)}>
    <${Av} id=${p.id} />${s.has(p.id) && html`<i class="ck">✓</i>`}<span class="ell">${p.name}</span>${amounts && s.has(p.id) && amounts[p.id] != null && html`<em>${amounts[p.id]}</em>`}</button>`)}</div>`;
}
const PersonRow = ({ value, onPick, withFund }) => html`<div class="hscroll">
  ${withFund && html`<button type="button" class=${'prow' + (value === 'fund' ? ' on' : '')} onClick=${() => onPick('fund')}><${Av} id="fund" /><span>公費</span></button>`}
  ${P.map(p => html`<button type="button" key=${p.id} class=${'prow' + (value === p.id ? ' on' : '')} onClick=${() => onPick(p.id)}><${Av} id=${p.id} /><span>${p.name}</span></button>`)}</div>`;
const CurSeg = ({ value, onChange }) => html`<div class="pill">${['JPY', 'TWD'].map(c => html`<button type="button" class=${value === c ? 'on' : ''} onClick=${() => onChange(c)}>${c === 'JPY' ? '¥ 日幣' : 'NT$ 台幣'}</button>`)}</div>`;
const AmountBox = ({ cur, setCur, value, onInput, readOnly, autoFocus }) => html`<div>
  <div class="amtbox"><${CurSeg} value=${cur} onChange=${setCur} />
    ${readOnly ? html`<div class="ro">${fmt(num(value))}</div>` : html`<input inputmode="numeric" placeholder="0" value=${value} autofocus=${autoFocus} onInput=${e => onInput(e.target.value.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, ''))} />`}</div>
  <div class="conv">${num(value) ? `≈ ${money(toCents(num(value), cur, RATE), other(cur))}` : `¥100 ≈ NT$${(RATE * 100).toFixed(2)}`}　匯率鎖定 ${CONFIG.rateDate}</div></div>`;
const CatCards = ({ value, onPick }) => html`<div class="catcards">${CATS.map(c => html`<button type="button" key=${c.id} class=${'catc' + (value === c.id ? ' on' : '')} onClick=${() => onPick(c.id)}><i>${c.icon}</i>${c.name}</button>`)}</div>`;

// ───────── 記一筆（新增／編輯支出）─────────
function AddSheet({ ctx, edit, preset, onClose }) {
  const { me, all } = ctx;
  const last = useMemo(() => all.filter(e => e.type === 'expense' && !e.deleted && e.by === me && !e.fund).sort((a, b) => b.at - a.at)[0], []);
  const [d, setD] = useState(() => edit ? {
    title: edit.title || '', cat: edit.cat || 'food', icon: edit.icon || '', currency: edit.currency, amount: String(edit.amount || ''),
    payer: edit.fund ? 'fund' : edit.payer, handler: edit.handler || me, people: edit.people.length ? edit.people : Object.keys(edit.shares),
    mode: edit.mode || 'equal', items: edit.items.length ? edit.items.map(it => ({ ...it, price: String(it.price) })) : [{ name: '', price: '', who: [] }],
    tax: edit.tax || 0, custom: edit.mode === 'custom' ? Object.fromEntries(Object.entries(edit.shares).map(([k, v]) => [k, String(v)])) : {},
    treat: !!edit.treat, date: edit.date || today(), note: edit.note || '', catTouched: true,
  } : {
    title: '', cat: 'food', icon: '', currency: 'JPY', amount: '', payer: preset && preset.fund ? 'fund' : me, handler: me,
    people: preset && preset.fund ? IDS.slice() : [], mode: 'equal', items: [{ name: '', price: '', who: [] }], tax: 0, custom: {}, treat: false,
    date: today(), note: '', catTouched: false,
  });
  const set = patch => setD(o => ({ ...o, ...(typeof patch === 'function' ? patch(o) : patch) }));
  const [openItem, setOpenItem] = useState(-1);
  const isFund = d.payer === 'fund', payerId = isFund ? d.handler : d.payer;

  // 智慧輸入列：「拉麵 1200 @陳昱」→ 品名、金額、參與者
  const atQ = (d.title.match(/[@＠]([^\s@＠]*)$/) || [])[1];
  const sgst = atQ != null ? P.filter(p => p.name.includes(atQ) && !d.people.includes(p.id)).slice(0, 8) : [];
  const cleanTitle = t => t.replace(/[@＠][^\s@＠]*/g, ' ').replace(/(^|\s)\d[\d,]*\s*$/, '').replace(/\s+/g, ' ').trim();
  const barNum = t => (t.replace(/[@＠][^\s@＠]*/g, ' ').match(/(?:^|\s)(\d[\d,]*)\s*$/) || [])[1];
  const onTitle = v => set(o => {
    const patch = { title: v };
    const m = barNum(v);
    if (m && o.mode !== 'items') patch.amount = String(num(m));
    if (!o.catTouched) for (const c of CATS) { const hit = c.presets.find(([, n]) => v.includes(n)); if (hit) { patch.cat = c.id; patch.icon = hit[0]; break; } }
    return patch;
  });
  const pickAt = id => set(o => ({ title: o.title.replace(/\s*[@＠][^\s@＠]*$/, ''), people: [...new Set([...o.people, id])] }));
  const toggle = id => set(o => ({ people: o.people.includes(id) ? o.people.filter(x => x !== id) : [...o.people, id] }));
  const setItem = (i, patch) => set(o => ({ items: o.items.map((it, k) => (k === i ? { ...it, ...patch } : it)) }));

  const r = useMemo(() => {
    let amount = 0, shares = {}, people = [], err = '';
    if (d.mode === 'items') {
      const its = d.items.filter(it => num(it.price) > 0).map(it => ({ ...it, price: num(it.price) }));
      const s = splitItems(its, d.tax, ordered(IDS, payerId));
      amount = s.total; shares = s.shares; people = ordered(Object.keys(shares), payerId);
      if (!its.length) err = '先加一道菜和價錢'; else if (s.unassigned) err = '還有品項沒選「誰吃的」';
    } else {
      amount = num(d.amount); people = ordered(d.people, payerId);
      if (!amount) err = '輸入金額就可以了';
      else if (!people.length) err = d.treat ? '點一下請了誰' : '點一下這筆要分給誰';
      else if (d.mode === 'custom' && !d.treat) {
        people.forEach(id => { if (num(d.custom[id]) > 0) shares[id] = num(d.custom[id]); });
        const diff = amount - sumv(shares);
        if (diff) err = diff > 0 ? `還有 ${orig(diff, d.currency)} 沒分完` : `分超過了 ${orig(-diff, d.currency)}`;
      } else shares = splitEqual(amount, people);
    }
    if (!err && d.treat && !isFund) shares = { [d.payer]: amount };
    if (!err && !payerId) err = '選一下誰先付';
    return { amount, shares, people, err };
  }, [d]);

  const save = () => {
    if (r.err) return;
    const cat = CAT[d.cat] || CAT.other;
    const e = {
      id: edit ? edit.id : newId(), type: 'expense', at: edit ? edit.at : Date.now(), by: edit ? edit.by : me, upd: Date.now(),
      title: cleanTitle(d.title) || cat.name, cat: d.cat, icon: d.icon || cat.icon, currency: d.currency, amount: r.amount, date: d.date || today(), note: d.note.trim(),
      mode: d.mode, people: r.people, shares: r.shares,
    };
    if (isFund) { e.fund = true; e.handler = d.handler; } else { e.payer = d.payer; if (d.treat) e.treat = true; }
    if (d.mode === 'items') { e.items = d.items.filter(it => num(it.price) > 0).map(it => ({ name: it.name.trim() || '品項', price: num(it.price), who: ordered(it.who) })); e.tax = d.tax; }
    if (edit && edit.disputes && Object.keys(edit.disputes).length) e.disputes = edit.disputes;
    ctx.act.saveEntry(e, edit);
    onClose();
  };
  const per = r.people.length && !r.err && d.mode === 'equal' && !d.treat ? r.shares[r.people[r.people.length - 1]] : 0;
  const okHint = d.treat && !isFund ? `🎁 ${nameOf(d.payer)} 請 ${r.people.length} 人，共 ${orig(r.amount, d.currency)}`
    : d.mode === 'equal' ? `${r.people.length} 人均分，每人約 ${orig(per, d.currency)}` : `共 ${orig(r.amount, d.currency)}，${r.people.length} 人分`;
  const cat = CAT[d.cat] || CAT.other;
  const shareLbl = Object.fromEntries(Object.entries(r.shares).map(([k, v]) => [k, fmt(v)]));

  return html`<${Sheet} title=${edit ? '修改這一筆' : isFund ? '公費支出' : '記一筆'} onClose=${onClose} full left="取消"
    footer=${html`<div class=${'hint' + (r.err ? '' : ' ok')}>${r.err || okHint}</div><button class="btn" disabled=${!!r.err} onClick=${save}>${edit ? '儲存修改' : '記下來'}</button>`}>
    <${CatCards} value=${d.cat} onPick=${id => set({ cat: id, catTouched: true, icon: '' })} />
    <div class="hscroll" style="margin-top:10px">${cat.presets.map(([ic, n]) => html`<button type="button" key=${n} class=${'pre' + (cleanTitle(d.title) === n ? ' on' : '')} onClick=${() => set(o => ({ title: n + (o.title.match(/\s\d[\d,]*\s*$/) || [''])[0], icon: ic, catTouched: true }))}>${ic} ${n}</button>`)}</div>

    <div class="lbl">品名<small>可以直接打「拉麵 1200 @名字」</small></div>
    <input class="fld" placeholder=${`例如：${cat.presets[0][1]}`} value=${d.title} onInput=${e => onTitle(e.target.value)} enterkeyhint="done" />
    ${sgst.length > 0 && html`<div class="sgst">${sgst.map(p => html`<button type="button" key=${p.id} onClick=${() => pickAt(p.id)}><${Av} id=${p.id} />${p.name}</button>`)}</div>`}

    <div class="lbl">金額${d.mode === 'items' && html`<small>由下方點餐明細自動加總</small>`}</div>
    <${AmountBox} cur=${d.currency} setCur=${c => set({ currency: c })} value=${d.mode === 'items' ? String(r.amount) : d.amount} onInput=${v => set({ amount: v })} readOnly=${d.mode === 'items'} />

    <div class="lbl">誰先付</div>
    <${PersonRow} value=${d.payer} withFund onPick=${id => set(o => ({ payer: id, treat: id === 'fund' ? false : o.treat, people: id === 'fund' && !o.people.length ? IDS.slice() : o.people }))} />
    ${isFund && html`<div class="lbl">經手人<small>誰從公費袋拿錢出來付</small></div><${PersonRow} value=${d.handler} onPick=${id => set({ handler: id })} />`}

    ${!isFund && html`<button type="button" class=${'treat' + (d.treat ? ' on' : '')} onClick=${() => set(o => ({ treat: !o.treat }))} aria-pressed=${d.treat}>
      <img src=${STK.heart} alt="" /><div><b>${d.treat ? `${nameOf(d.payer)}：這餐我請！` : '這餐請大家'}</b><span>${d.treat ? '不會產生欠款，會記進請客榜' : '打開後不分帳，由付款人全包'}</span></div><i class="sw"></i></button>`}

    <div class="lbl">${d.treat && !isFund ? '請了誰' : '怎麼分'}<span class="r">
      ${d.mode !== 'items' && html`<button type="button" class="mini" onClick=${() => set({ people: IDS.slice() })}>全員</button>
      ${last && html`<button type="button" class="mini" onClick=${() => set({ people: last.people.slice() })}>同上一筆</button>`}
      <button type="button" class="mini" onClick=${() => set({ people: [] })}>清空</button>`}</span></div>
    ${!(d.treat && !isFund) && html`<div class="seg" style="margin-bottom:10px">${[['equal', '均分'], ['items', '點餐明細'], ['custom', '自訂金額']].map(([k, n]) => html`<button type="button" class=${d.mode === k ? 'on' : ''} onClick=${() => set({ mode: k })}>${n}</button>`)}</div>`}

    ${d.mode !== 'items' && html`<div class="box"><${PeoplePicker} sel=${d.people} onToggle=${toggle} amounts=${d.mode === 'equal' && !d.treat && !r.err ? shareLbl : null} /></div>`}

    ${d.mode === 'custom' && !d.treat && d.people.length > 0 && html`<div class="box" style="margin-top:10px">
      ${ordered(d.people, payerId).map(id => html`<div class="crow" key=${id}><${Av} id=${id} size=${32} /><span class="grow">${nameOf(id)}</span><span class="mute sm">${sym(d.currency)}</span>
        <input inputmode="numeric" placeholder="0" value=${d.custom[id] || ''} onInput=${e => set(o => ({ custom: { ...o.custom, [id]: e.target.value.replace(/[^\d]/g, '') } }))} /></div>`)}
      <div class="sumline"><span>已分 ${orig(sumv(Object.fromEntries(d.people.map(id => [id, num(d.custom[id])]))), d.currency)} / ${orig(num(d.amount), d.currency)}</span>
        <button type="button" class="mini" onClick=${() => set(o => { const fixed = o.people.filter(id => num(o.custom[id]) > 0), rest = ordered(o.people.filter(id => !(num(o.custom[id]) > 0)), payerId);
          const left = num(o.amount) - fixed.reduce((a, id) => a + num(o.custom[id]), 0); if (left <= 0 || !rest.length) return {}; const sp = splitEqual(left, rest);
          return { custom: { ...o.custom, ...Object.fromEntries(rest.map(id => [id, String(sp[id])])) } }; })}>剩下的平分</button></div></div>`}

    ${d.mode === 'items' && html`<div class="box">
      ${d.items.map((it, i) => html`<div class="iitem" key=${i}>
        <div class="irow"><input placeholder=${`第 ${i + 1} 道（例：豚骨拉麵）`} value=${it.name} onInput=${e => setItem(i, { name: e.target.value })} />
          <input class="p" inputmode="numeric" placeholder="價錢" value=${it.price} onInput=${e => setItem(i, { price: e.target.value.replace(/[^\d]/g, '') })} />
          <button type="button" class="x" aria-label="刪除品項" onClick=${() => { set(o => ({ items: o.items.length > 1 ? o.items.filter((_, k) => k !== i) : [{ name: '', price: '', who: [] }] })); setOpenItem(-1); }}>×</button></div>
        <button type="button" class=${'iwho' + (num(it.price) > 0 && !it.who.length ? ' warn' : '')} onClick=${() => setOpenItem(openItem === i ? -1 : i)}>
          ${it.who.length ? html`<${Avs} ids=${ordered(it.who)} max=${7} /><span>${it.who.length === 1 ? nameOf(it.who[0]) : `${it.who.length} 人一起吃`}</span>` : html`<span>👆 點這裡選「誰吃的」</span>`}
          <span style="margin-left:auto">${openItem === i ? '收合' : '選人'}</span></button>
        ${openItem === i && html`<div style="padding:6px 0 2px"><div class="row" style="justify-content:flex-end;margin-bottom:4px"><button type="button" class="mini" onClick=${() => setItem(i, { who: IDS.slice() })}>全員共吃</button><button type="button" class="mini" onClick=${() => setItem(i, { who: [] })}>清空</button></div>
          <${PeoplePicker} sel=${it.who} onToggle=${id => setItem(i, { who: it.who.includes(id) ? it.who.filter(x => x !== id) : [...it.who, id] })} /></div>`}
      </div>`)}
      <button type="button" class="btn ghost sm2" style="width:100%;margin-top:12px" onClick=${() => { set(o => ({ items: [...o.items, { name: '', price: '', who: [] }] })); setOpenItem(d.items.length); }}>＋ 再加一道</button>
      <div class="sumline"><span>稅金</span><div class="pill">${[[0, '已含稅'], [8, '+8%'], [10, '+10%']].map(([v, n]) => html`<button type="button" class=${d.tax === v ? 'on' : ''} onClick=${() => set({ tax: v })}>${n}</button>`)}</div></div>
      ${r.people.length > 0 && html`<div style="margin-top:10px;border-top:1px solid var(--line);padding-top:6px">${r.people.map(id => html`<div class="srow" key=${id}><${Av} id=${id} /><span class="grow">${nameOf(id)}</span><b>${orig(r.shares[id], d.currency)}</b></div>`)}</div>`}
    </div>`}

    <div class="two" style="margin-top:4px"><div><div class="lbl">日期</div><input class="fld" type="date" value=${d.date} onInput=${e => set({ date: e.target.value })} /></div>
      <div><div class="lbl">備註</div><input class="fld" placeholder="可不填" value=${d.note} onInput=${e => set({ note: e.target.value })} /></div></div>
  <//>`;
}

// ───────── 收公費 ─────────
function FundInSheet({ ctx, edit, onClose }) {
  const [d, setD] = useState(() => edit ? { collector: edit.collector, currency: edit.currency, each: String(Object.values(edit.shares)[0] || ''), people: Object.keys(edit.shares), date: edit.date, note: edit.note || '' }
    : { collector: ctx.me, currency: 'JPY', each: '', people: IDS.slice(), date: today(), note: '' });
  const set = p => setD(o => ({ ...o, ...p }));
  const each = num(d.each), err = !each ? '輸入每人繳多少' : !d.people.length ? '選一下誰繳了' : '';
  const save = () => {
    const e = { id: edit ? edit.id : newId(), type: 'fundIn', at: edit ? edit.at : Date.now(), by: edit ? edit.by : ctx.me, upd: Date.now(), title: '收公費', collector: d.collector, currency: d.currency,
      shares: Object.fromEntries(ordered(d.people).map(id => [id, each])), date: d.date || today(), note: d.note.trim() };
    if (edit && Object.keys(edit.disputes).length) e.disputes = edit.disputes;
    ctx.act.saveEntry(e, edit); onClose();
  };
  return html`<${Sheet} title=${edit ? '修改收公費' : '收公費'} onClose=${onClose} full left="取消"
    footer=${html`<div class=${'hint' + (err ? '' : ' ok')}>${err || `${d.people.length} 人 × ${orig(each, d.currency)} = ${orig(each * d.people.length, d.currency)}，由 ${nameOf(d.collector)} 保管`}</div><button class="btn" disabled=${!!err} onClick=${save}>${edit ? '儲存修改' : '收好了'}</button>`}>
    <div class="lbl">每人繳多少</div>
    <${AmountBox} cur=${d.currency} setCur=${c => set({ currency: c })} value=${d.each} onInput=${v => set({ each: v })} />
    <div class="lbl">誰收的<small>錢放在誰那裡</small></div>
    <${PersonRow} value=${d.collector} onPick=${id => set({ collector: id })} />
    <div class="lbl">誰繳了<span class="r"><button type="button" class="mini" onClick=${() => set({ people: IDS.slice() })}>全員</button><button type="button" class="mini" onClick=${() => set({ people: [] })}>清空</button></span></div>
    <div class="box"><${PeoplePicker} sel=${d.people} onToggle=${id => set({ people: d.people.includes(id) ? d.people.filter(x => x !== id) : [...d.people, id] })} /></div>
    <div class="two"><div><div class="lbl">日期</div><input class="fld" type="date" value=${d.date} onInput=${e => set({ date: e.target.value })} /></div>
      <div><div class="lbl">備註</div><input class="fld" placeholder="例：第一次收" value=${d.note} onInput=${e => set({ note: e.target.value })} /></div></div>
  <//>`;
}

// ───────── 轉帳／私下借還（選填）─────────
function TransferSheet({ ctx, edit, onClose }) {
  const [d, setD] = useState(() => edit ? { from: edit.from, to: edit.to, currency: edit.currency, amount: String(edit.amount), title: edit.title || '', date: edit.date }
    : { from: ctx.me, to: '', currency: 'TWD', amount: '', title: '還款', date: today() });
  const set = p => setD(o => ({ ...o, ...p }));
  const err = !num(d.amount) ? '輸入金額' : !d.to ? '選一下給誰' : d.from === d.to ? '不能自己給自己' : '';
  const save = () => {
    const e = { id: edit ? edit.id : newId(), type: 'transfer', at: edit ? edit.at : Date.now(), by: edit ? edit.by : ctx.me, upd: Date.now(), title: d.title.trim() || '轉帳', from: d.from, to: d.to, currency: d.currency, amount: num(d.amount), date: d.date || today() };
    if (edit && Object.keys(edit.disputes).length) e.disputes = edit.disputes;
    ctx.act.saveEntry(e, edit); onClose();
  };
  return html`<${Sheet} title="登記轉帳／借還款" onClose=${onClose} full left="取消"
    footer=${html`<div class=${'hint' + (err ? '' : ' ok')}>${err || `${nameOf(d.from)} 給 ${nameOf(d.to)} ${orig(num(d.amount), d.currency)}`}</div><button class="btn" disabled=${!!err} onClick=${save}>記下來</button>`}>
    <p class="sm mute" style="margin:2px 2px 0">私下借錢、提早還款想留紀錄時再用；登記後會算進結算。</p>
    <div class="seg" style="margin-top:12px">${['還款', '借款', '代收代付'].map(n => html`<button type="button" class=${d.title === n ? 'on' : ''} onClick=${() => set({ title: n })}>${n}</button>`)}</div>
    <div class="lbl">金額</div><${AmountBox} cur=${d.currency} setCur=${c => set({ currency: c })} value=${d.amount} onInput=${v => set({ amount: v })} />
    <div class="lbl">誰拿錢出來</div><${PersonRow} value=${d.from} onPick=${id => set({ from: id })} />
    <div class="lbl">給誰</div><${PersonRow} value=${d.to} onPick=${id => set({ to: id })} />
    <div class="lbl">日期</div><input class="fld" type="date" value=${d.date} onInput=${e => set({ date: e.target.value })} />
  <//>`;
}

// ───────── 個人記帳 ─────────
function PersonalSheet({ ctx, edit, onClose }) {
  const [d, setD] = useState(() => edit ? { title: edit.title, cat: edit.cat, icon: edit.icon || '', currency: edit.currency, amount: String(edit.amount), date: edit.date }
    : { title: '', cat: 'shop', icon: '', currency: 'JPY', amount: '', date: today() });
  const set = p => setD(o => ({ ...o, ...p }));
  const cat = CAT[d.cat] || CAT.other, err = !num(d.amount) ? '輸入金額就可以了' : '';
  const save = () => { ctx.act.saveEntry({ id: edit ? edit.id : newId(), type: 'personal', owner: ctx.me, by: ctx.me, at: edit ? edit.at : Date.now(), upd: Date.now(), title: d.title.trim() || cat.name, cat: d.cat, icon: d.icon || cat.icon, currency: d.currency, amount: num(d.amount), date: d.date || today() }, edit); onClose(); };
  return html`<${Sheet} title=${edit ? '修改個人花費' : '個人花費'} onClose=${onClose} full left="取消"
    right=${edit && html`<button style="color:var(--minus)" onClick=${() => { ctx.act.removeEntry(edit); onClose(); }}>刪除</button>`}
    footer=${html`<div class=${'hint' + (err ? '' : ' ok')}>${err || '只有你自己的「我的」頁看得到，不會算進團體帳'}</div><button class="btn" disabled=${!!err} onClick=${save}>記下來</button>`}>
    <${CatCards} value=${d.cat} onPick=${id => set({ cat: id, icon: '' })} />
    <div class="hscroll" style="margin-top:10px">${cat.presets.map(([ic, n]) => html`<button type="button" key=${n} class=${'pre' + (d.title === n ? ' on' : '')} onClick=${() => set({ title: n, icon: ic })}>${ic} ${n}</button>`)}</div>
    <div class="lbl">品名</div><input class="fld" placeholder=${`例如：${cat.presets[0][1]}`} value=${d.title} onInput=${e => set({ title: e.target.value })} />
    <div class="lbl">金額</div><${AmountBox} cur=${d.currency} setCur=${c => set({ currency: c })} value=${d.amount} onInput=${v => set({ amount: v })} />
    <div class="lbl">日期</div><input class="fld" type="date" value=${d.date} onInput=${e => set({ date: e.target.value })} />
  <//>`;
}

// ───────── 單筆明細＋異議 ─────────
function DetailSheet({ ctx, id, onClose }) {
  const e = ctx.all.find(x => x.id === id);
  const [txt, setTxt] = useState(''), [reply, setReply] = useState({});
  if (!e) return null;
  const m = meta(e), fx = effects(e, RATE), mine = e.by === ctx.me, cur = e.currency, total = entryAmount(e);
  const disputes = Object.entries(e.disputes || {}).sort((a, b) => a[1].at - b[1].at);
  const shareIds = ordered(Object.keys(e.shares), payerOf(e));
  const editKind = e.type === 'fundIn' ? 'fundIn' : e.type === 'transfer' ? 'transfer' : 'add';
  return html`<${Sheet} title="明細" onClose=${onClose} full
    footer=${e.deleted ? html`<div class="hint">這一筆已經刪除</div>` : mine ? html`<div class="two"><button class="btn danger" onClick=${() => ctx.confirm({ text: `確定刪除「${m.title}」？\n刪除會留在活動紀錄裡。`, ok: '刪除', img: STK.gasp, onOk: () => { ctx.act.removeEntry(e); onClose(); } })}>刪除</button><button class="btn" onClick=${() => ctx.open({ k: editKind, edit: e })}>修改</button></div>`
      : html`<div class="hint ok">這筆由 ${nameOf(e.by)} 記錄。覺得哪裡不對，可以在上面提出異議</div>`}>
    <div class="dhead"><div class=${'ico ' + m.cls}>${m.icon}</div><h3>${m.title}${e.deleted && html`<span class="tag no">已刪除</span>`}</h3>
      <div class="big">${orig(total, cur)}</div><div class="sm mute">≈ ${money(fx.total, other(cur))}　·　${dayLabel(e.date).md} ${dayLabel(e.date).w}</div></div>
    ${e.treat && html`<div class="treatban"><img src=${STK.heart} alt="" /><span>${nameOf(e.payer)} 請客！大家記得說謝謝 ♡</span></div>`}
    <div class="card">
      ${e.type === 'expense' && html`<div class="kv"><span class="k">${e.fund ? '付款' : '誰先付'}</span>${e.fund ? html`<span class="who"><${Av} id="fund" />公費（${nameOf(e.handler)} 經手）</span>` : html`<${Who} id=${e.payer} />`}</div>`}
      ${e.type === 'fundIn' && html`<div class="kv"><span class="k">誰保管</span><${Who} id=${e.collector} /></div>`}
      ${e.type === 'transfer' && html`<div class="kv"><span class="k">誰給誰</span><span class="row" style="gap:6px"><${Who} id=${e.from} /> → <${Who} id=${e.to} /></span></div>`}
      <div class="kv"><span class="k">記錄人</span><span class="who"><${Av} id=${e.by} />${nameOf(e.by)}<span class="mute xs">　${clock(e.at)}${e.upd > e.at + 5000 ? '（改過）' : ''}</span></span></div>
      ${e.note && html`<div class="kv"><span class="k">備註</span><span>${e.note}</span></div>`}
    </div>
    ${e.type === 'expense' && e.treat && html`<div class="sec-h" style="margin-top:18px"><h2>被請的人</h2></div><div class="card"><div class="row wrap" style="gap:8px 12px">${e.people.map(id => html`<${Who} id=${id} key=${id} />`)}</div></div>`}
    ${e.type !== 'transfer' && !e.treat && html`<div class="sec-h" style="margin-top:18px"><h2>${e.type === 'fundIn' ? '誰繳了' : '每個人分攤'}</h2><span class="sm mute">${shareIds.length} 人</span></div>
      <div class="card">${shareIds.map(sid => html`<div class="srow" key=${sid}><${Av} id=${sid} /><span class="grow">${nameOf(sid)}${sid === ctx.me ? html`<span class="tag ok">我</span>` : ''}</span>
        <div><b>${orig(e.shares[sid], cur)}</b><small>≈ ${money(fx.sharesC[sid], other(cur))}</small></div></div>`)}</div>`}
    ${e.items.length > 0 && html`<div class="sec-h" style="margin-top:18px"><h2>點餐明細</h2><span class="sm mute">${e.tax ? `外加 ${e.tax}% 稅` : '已含稅'}</span></div>
      <div class="card">${e.items.map((it, i) => html`<div class="kv" key=${i}><span class="grow ell">${it.name}</span><${Avs} ids=${it.who} max=${4} /><b class="num">${orig(it.price, cur)}</b></div>`)}</div>`}

    <div class="sec-h" style="margin-top:18px"><h2>異議與討論</h2><span class="sm mute">${disputes.length ? `${disputes.length} 則` : ''}</span></div>
    ${disputes.map(([did, dp]) => html`<div class=${'dsp' + (dp.status === 'open' ? '' : ' done')} key=${did}>
      <div class="row"><${Who} id=${dp.by} /><span class="mute xs">${clock(dp.at)}</span><span class=${'tag ' + (dp.status === 'accepted' ? 'ok' : dp.status === 'rejected' ? 'no' : '')} style="margin-left:auto">${dp.status === 'open' ? '等待回覆' : dp.status === 'accepted' ? '已接受' : '維持原樣'}</span></div>
      <p class="q">${dp.text}</p>
      ${dp.reply && html`<p class="sm ink2">↳ ${nameOf(e.by)}：${dp.reply}</p>`}
      ${dp.status === 'open' && mine && !e.deleted && html`<input class="fld" style="height:42px;margin:6px 0 8px" placeholder="回覆一句（可不填）" value=${reply[did] || ''} onInput=${ev => setReply({ ...reply, [did]: ev.target.value })} />
        <div class="two"><button class="btn ghost sm2" onClick=${() => ctx.act.resolve(e, did, 'rejected', reply[did])}>維持原樣</button><button class="btn sm2" onClick=${() => { ctx.act.resolve(e, did, 'accepted', reply[did]); ctx.open({ k: editKind, edit: e }); }}>接受並修改</button></div>`}
    </div>`)}
    ${!mine && !e.deleted && html`<div class="card" style="margin-top:8px"><textarea class="fld" rows="2" placeholder="哪裡怪怪的？例如：我那天沒吃、金額應該是 ¥5,200" value=${txt} onInput=${ev => setTxt(ev.target.value)}></textarea>
      <button class="btn warm sm2" style="width:100%;margin-top:8px" disabled=${!txt.trim()} onClick=${() => { ctx.act.dispute(e, txt.trim()); setTxt(''); }}>✋ 我有異議</button>
      <p class="xs mute" style="margin-top:6px;text-align:center">會通知 ${nameOf(e.by)}，由記錄人決定是否修改</p></div>`}
    ${mine && !disputes.length && html`<p class="sm mute" style="text-align:center;padding:8px">目前沒有人有意見</p>`}
  <//>`;
}

// ───────── 活動紀錄 ─────────
function ActivitySheet({ ctx, onClose }) {
  const logs = useMemo(() => Object.values(ctx.store.logs || {}).sort((a, b) => b.at - a.at).slice(0, 400), [ctx.store.logs]);
  return html`<${Sheet} title="活動紀錄" onClose=${onClose} full>
    <p class="sm mute" style="text-align:center;margin-bottom:6px">誰在什麼時候動了什麼，全員都看得到</p>
    ${!logs.length ? html`<div class="empty"><img src=${STK.peek} alt="" /><b>還沒有任何動靜</b>記下第一筆就會出現在這裡</div>` : html`<div class="card">${logs.map(l => html`<button class="log" key=${l.id} onClick=${() => l.eid && ctx.all.some(e => e.id === l.eid) && ctx.open({ k: 'detail', id: l.eid })}>
      <${Av} id=${l.by} /><div class="grow"><p><b>${nameOf(l.by)}</b> ${l.text}</p><time>${clock(l.at)}</time></div></button>`)}</div>`}
  <//>`;
}

// ───────── 大清算 ─────────
function RevealSheet({ ctx, onClose }) {
  const { S, me, cur } = ctx;
  const top = (o, f = v => v) => { const a = IDS.map(id => [id, f(o[id])]).filter(x => x[1] > 0).sort((x, y) => y[1] - x[1]); return a[0]; };
  const low = (() => { const a = IDS.map(id => [id, S.spent[id] + S.personal[id]]).filter(x => x[1] > 0).sort((x, y) => x[1] - y[1]); return a.length > 1 ? a[0] : null; })();
  const catTop = c => top(Object.fromEntries(IDS.map(id => [id, (S.spentByCat[id][c] || 0) + (S.personalByCat[id][c] || 0)])));
  const debtor = (() => { const a = IDS.map(id => [id, -(S.balance[id] + Math.max(0, S.fundHeld[id]))]).sort((x, y) => y[1] - x[1])[0]; return a && a[1] >= 100 ? a : null; })();
  const A = [
    ['🏦', '行動提款機', '先墊最多錢', top(S.paid), v => money(v, cur)],
    ['🎁', '請客大戶', '請客金額最高', top(S.treat), v => money(v, cur)],
    ['🍜', '吃貨之王', '餐飲花最多', catTop('food'), v => money(v, cur)],
    ['🛍️', '購物魔人', '購物花最多', catTop('shop'), v => money(v, cur)],
    ['✍️', '記帳小天使', '記最多筆帳', top(S.recorded), v => `${v} 筆`],
    ['🧐', '糾察隊長', '提出最多異議', top(S.disputes), v => `${v} 次`],
    ['🍃', '省錢仙人', '總花費最少', low, v => money(v, cur)],
    ['💸', '你還願意還錢嗎？', '目前欠最多', debtor, v => money(v, cur)],
  ].filter(a => a[3]);
  const held = Math.max(0, S.fundHeld[me]), b = S.balance[me] + held, even = Math.abs(b) < 100;
  const conf = useMemo(() => Array.from({ length: 26 }, (_, i) => ({ l: (i * 37) % 100, d: (i % 9) * 0.12, c: ['#F7C56B', '#E6D7BA', '#9DB4D3', '#F6BFC6', '#BFDDB0'][i % 5] })), []);
  return html`<${Sheet} title="大清算" onClose=${onClose} full>
    <div class="report"><div class="confetti">${conf.map((c, i) => html`<i key=${i} style=${`left:${c.l}%;background:${c.c};animation-delay:${c.d}s`}></i>`)}</div>
      <img class="m" src=${even ? STK.cheer : b > 0 ? STK.bag : STK.fly} alt="" />
      <div class="ttl">${nameOf(me)} 的傲人成績</div>
      <div class="big">${money(S.spent[me] + S.personal[me], cur)}</div>
      <div class="sm ink2">這趟總共花了（團體分攤 ${money(S.spent[me], cur)}${S.personal[me] ? `＋個人 ${money(S.personal[me], cur)}` : ''}）</div>
      <div class="row wrap" style="justify-content:center;margin-top:10px;gap:6px"><span class="chip">先墊 ${money(S.paid[me], cur)}</span>${S.treat[me] > 0 && html`<span class="chip">請客 ${money(S.treat[me], cur)}</span>`}
        <span class="chip" style=${even ? '' : `color:var(--${b > 0 ? 'plus' : 'minus'})`}>${even ? '已經打平' : b > 0 ? `等著收 ${money(b, cur)}` : `該還 ${money(-b, cur)}`}</span>${held >= 100 && html`<span class="chip">👛 手上公費 ${money(held, cur)} 要退給大家</span>`}</div></div>
    <div class="sec"><div class="sec-h"><h2>頒獎典禮<span class="en">Awards</span></h2></div>
      ${A.length ? A.map((a, i) => html`<div class="award" key=${a[1]} style=${`animation-delay:${0.15 + i * 0.09}s`}><div class="em">${a[0]}</div><div class="grow"><div class="ti">${a[1]}</div><div class="xs mute">${a[2]} · ${a[4](a[3][1])}</div></div><div style="text-align:center"><${Av} id=${a[3][0]} /><div class="xs">${nameOf(a[3][0])}</div></div></div>`)
        : html`<div class="empty"><img src=${STK.sleep} alt="" />還沒有帳可以算</div>`}</div>
    <div class="sec"><div class="sec-h"><h2>花費排行<span class="en">Ranking</span></h2></div>
      <div class="card"><${Bars} rows=${IDS.map(id => [nameOf(id), S.spent[id] + S.personal[id]]).filter(x => x[1] > 0).sort((x, y) => y[1] - x[1])} cur=${cur} /></div></div>
    <button class="btn" style="margin-top:18px" onClick=${onClose}>看轉帳清單</button>
  <//>`;
}
const Bars = ({ rows, cur }) => { const mx = Math.max(1, ...rows.map(r => r[1])); return rows.length ? html`<div class="bars">${rows.map(r => html`<div class="b" key=${r[0]}><span class="ell">${r[0]}</span><span><i style=${`width:${Math.max(2, (r[1] / mx) * 100)}%`}></i></span><b>${money(r[1], cur)}</b></div>`)}</div>` : html`<p class="sm mute" style="text-align:center">還沒有資料</p>`; };

// ───────── 分頁：帳本 ─────────
function EntryRow({ e, ctx }) {
  const m = meta(e), n = openDisputes(e).length, c = effects(e, RATE).total || toCents(e.amount, e.currency, RATE);
  return html`<button class="item" onClick=${() => ctx.open(e.type === 'personal' ? { k: 'personal', edit: e } : { k: 'detail', id: e.id })}>
    <div class=${'ico ' + m.cls}>${m.icon}</div>
    <div class="grow"><div class="t ell">${m.title}${n > 0 && html`<span class="tag">異議 ${n}</span>`}</div><div class="s ell">${m.sub}${e.note ? ` · ${e.note}` : ''}</div></div>
    <div class="amt"><b>${orig(entryAmount(e), e.currency)}</b><span>≈ ${money(c, other(e.currency))}</span></div></button>`;
}
function Home({ ctx }) {
  const { S, me, cur, all } = ctx;
  const [q, setQ] = useState(''), [day, setDay] = useState(''), [sumOpen, setSumOpen] = useState('');
  const group = useMemo(() => all.filter(e => !e.deleted && e.type !== 'personal'), [all]);
  const days = useMemo(() => [...new Set(group.map(e => e.date))].sort().reverse(), [group]);
  const list = useMemo(() => {
    const toks = q.trim().split(/\s+/).filter(Boolean);
    return group.filter(e => (!day || e.date === day) && toks.every(t => {
      if (/^[@＠]/.test(t)) { const k = t.slice(1); const ids = P.filter(p => p.name.includes(k)).map(p => p.id); const inv = involved(e); return !k || ids.some(id => inv.has(id)); }
      const m = meta(e); return [m.title, m.sub, e.note, (CAT[e.cat] || {}).name, ...e.items.map(i => i.name)].join(' ').toLowerCase().includes(t.toLowerCase());
    })).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.at - a.at));
  }, [group, q, day]);
  const byDay = useMemo(() => { const m = new Map(); for (const e of list) { if (!m.has(e.date)) m.set(e.date, []); m.get(e.date).push(e); } return [...m]; }, [list]);
  const held = Math.max(0, S.fundHeld[me]), b = S.balance[me] + held, even = Math.abs(b) < 100;
  const todo = group.filter(e => e.by === me && openDisputes(e).length);
  const daySum = es => {
    const paid = {}, spent = {}; let tot = 0;
    for (const e of es) { if (e.type !== 'expense') continue; const fx = effects(e, RATE); tot += fx.total; const k = e.fund ? 'fund' : e.payer; paid[k] = (paid[k] || 0) + fx.total; for (const id in fx.sharesC) spent[id] = (spent[id] || 0) + fx.sharesC[id]; }
    return { tot, paid: Object.entries(paid).sort((a, b) => b[1] - a[1]), spent };
  };
  return html`<div class="page">
    ${!ctx.store.cloud && html`<div class="banner">🔌 單機試用中：資料只存在這支手機。設定雲端後全員才會同步（見 README）。</div>`}
    ${ctx.store.cloud && ctx.store.status !== 'online' && html`<div class="banner">📡 ${ctx.store.status === 'connecting' ? '連線中…' : '目前離線'}${ctx.store.pending ? `，有 ${ctx.store.pending} 筆等連上線後自動送出` : '，先照常記，連上線會自動同步'}</div>`}
    <div class="hero"><div class="arch" dangerouslySetInnerHTML=${{ __html: ARCH }}></div><img class="masc" src=${even ? STK.coin : b > 0 ? STK.bag : STK.wallet} alt="" />
      <div class="txt"><div class="hello">嗨，${nameOf(me)}</div>
        <div class="state">${even ? '目前剛好打平' : b > 0 ? '大家還欠你' : '你還欠大家'}</div>
        <div class="big" style=${even ? '' : `color:var(--${b > 0 ? 'plus' : 'minus'})`}>${money(even ? 0 : Math.abs(b), cur)}</div>
        <div class="row wrap" style="gap:5px;margin-top:8px"><span class="chip">我的分攤 ${money(S.spent[me], cur)}</span><span class="chip">先墊 ${money(S.paid[me], cur)}</span>${held >= 100 && html`<span class="chip">👛 保管公費 ${money(held, cur)}</span>`}</div></div></div>
    ${todo.length > 0 && html`<button class="card row" style="width:100%;margin-top:12px;text-align:left;background:var(--ember-soft);border-color:#F3D38F" onClick=${() => ctx.open({ k: 'detail', id: todo[0].id })}>
      <img src=${STK.shock} alt="" style="width:52px" /><div class="grow"><b style="color:#8A6212">有 ${todo.length} 筆帳被提出異議</b><div class="sm" style="color:#9A7B3C">你是記錄人，點這裡看看要不要修改</div></div><span>›</span></button>`}
    <div class="search">${I.search}<input placeholder="搜尋品名、分類，或打 @名字" value=${q} onInput=${e => setQ(e.target.value)} enterkeyhint="search" />${q && html`<button class="mute" onClick=${() => setQ('')}>清除</button>`}</div>
    ${days.length > 1 && html`<div class="hscroll" style="margin-top:10px"><button class=${'daychip' + (!day ? ' on' : '')} onClick=${() => setDay('')}>全部</button>
      ${days.map(d => html`<button key=${d} class=${'daychip' + (day === d ? ' on' : '')} onClick=${() => setDay(day === d ? '' : d)}>${dayLabel(d).md} ${dayLabel(d).w}</button>`)}</div>`}
    ${!group.length ? html`<div class="empty" style="margin-top:20px"><img src=${STK.sleep} alt="" /><b>帳本還是空的</b>按下面那顆橘色拱心石，記下第一筆</div>`
      : !list.length ? html`<div class="empty"><img src=${STK.think} alt="" /><b>找不到符合的帳</b>換個關鍵字試試</div>`
      : byDay.map(([d, es]) => { const ds = sumOpen === d ? daySum(es) : null, tot = es.reduce((a, e) => a + (e.type === 'expense' ? effects(e, RATE).total : 0), 0);
        return html`<div key=${d}><div class="dayhead"><span class="d">${dayLabel(d).md}</span><span class="w">${dayLabel(d).w}${d === today() ? ' · 今天' : ''}</span><span class="tot num">${money(tot, cur)}</span><button class="daybtn" onClick=${() => setSumOpen(sumOpen === d ? '' : d)}>${sumOpen === d ? '收合' : '日結'}</button></div>
          ${ds && html`<div class="daysum"><div class="kv"><b class="serif">這天一共花了</b><b class="num">${money(ds.tot, cur)}</b></div><div class="kv"><span>我這天的分攤</span><b class="num">${money(ds.spent[me] || 0, cur)}</b></div>
            <div style="border-top:1px dashed var(--sand);margin:6px 0 4px"></div><div class="xs mute" style="margin-bottom:2px">誰先付了多少</div>
            ${ds.paid.map(([id, v]) => html`<div class="kv" key=${id}><${Who} id=${id} /><span class="num">${money(v, cur)}</span></div>`)}
            <div style="border-top:1px dashed var(--sand);margin:6px 0 4px"></div><div class="xs mute" style="margin-bottom:2px">每個人這天的分攤</div>
            ${ordered(Object.keys(ds.spent)).map(id => html`<div class="kv" key=${id}><${Who} id=${id} /><span class="num">${money(ds.spent[id], cur)}</span></div>`)}</div>`}
          <div class="list">${es.map(e => html`<${EntryRow} e=${e} ctx=${ctx} key=${e.id} />`)}</div></div>`; })}
  </div>`;
}

// ───────── 分頁：公費 ─────────
function FundTab({ ctx }) {
  const { S, cur, all } = ctx;
  const hist = all.filter(e => !e.deleted && (e.type === 'fundIn' || (e.type === 'expense' && e.fund))).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.at - a.at));
  const left = S.fundIn - S.fundOut, holders = IDS.filter(id => Math.abs(S.fundHeld[id]) >= 1), members = IDS.filter(id => S.fundPaid[id] || S.fundUsed[id]);
  return html`<div class="page">
    <div class="card"><div class="fundhero"><img src=${STK.piggy} alt="" /><div><div class="sm ink2">公費還剩</div><div class="big" style=${left < 0 ? 'color:var(--minus)' : ''}>${money(left, cur)}</div><div class="xs mute">≈ ${money(left, other(cur))}</div></div></div>
      <div class="stat3" style="margin-top:10px"><div><b>${money(S.fundIn, cur)}</b><span>總共收了</span></div><div><b>${money(S.fundOut, cur)}</b><span>已經花掉</span></div><div><b>${hist.length}</b><span>筆紀錄</span></div></div>
      <div class="two" style="margin-top:12px"><button class="btn ghost" onClick=${() => ctx.open({ k: 'fundIn' })}>＋ 收公費</button><button class="btn" onClick=${() => ctx.open({ k: 'add', preset: { fund: true } })}>公費支出</button></div></div>
    ${holders.length > 0 && html`<div class="sec"><div class="sec-h"><h2>錢在誰那裡<span class="en">Keepers</span></h2></div><div class="card">${holders.map(id => html`<div class="kv" key=${id}><${Who} id=${id} /><b class=${'num' + (S.fundHeld[id] < 0 ? ' minus' : '')}>${S.fundHeld[id] < 0 ? '先墊 ' : ''}${money(Math.abs(S.fundHeld[id]), cur)}</b></div>`)}</div></div>`}
    ${members.length > 0 && html`<div class="sec"><div class="sec-h"><h2>每個人的公費<span class="en">Members</span></h2><span class="xs mute">繳了 − 用掉 ＝ 可退</span></div>
      <div class="card">${members.map(id => { const v = S.fundPaid[id] - S.fundUsed[id]; return html`<div class="kv" key=${id}><${Who} id=${id} /><span class="xs mute" style="margin-left:auto">${money(S.fundPaid[id], cur)} − ${money(S.fundUsed[id], cur)}</span><b class=${'num ' + (v < 0 ? 'minus' : 'plus')} style="min-width:74px;text-align:right">${money(v, cur)}</b></div>`; })}</div>
      <p class="xs mute" style="margin:6px 4px 0">剩下的公費會自動併進「結算」，不用另外算。</p></div>`}
    <div class="sec"><div class="sec-h"><h2>收支紀錄<span class="en">History</span></h2></div>
      ${hist.length ? html`<div class="list">${hist.map(e => html`<${EntryRow} e=${e} ctx=${ctx} key=${e.id} />`)}</div>` : html`<div class="empty"><img src=${STK.look} alt="" /><b>還沒有公費紀錄</b>先按「收公費」，把大家繳的錢記下來</div>`}</div>
  </div>`;
}

// ───────── 分頁：結算 ─────────
function SettleTab({ ctx }) {
  const { S, me, cur } = ctx;
  const { rounded, transfers } = useMemo(() => settle(S.balance), [S]);
  const mx = Math.max(1, ...IDS.map(id => Math.abs(rounded[id])));
  const rows = IDS.map(id => [id, rounded[id]]).sort((a, b) => b[1] - a[1]);
  const amt = v => money(v * 100, cur);
  const copy = async () => {
    const lines = [`【${CONFIG.appName}】${CONFIG.tripName} 轉帳清單`, ...transfers.map(t => `・${nameOf(t.from)} → ${nameOf(t.to)}　NT$${fmt(t.amount)}（≈ ¥${fmt(t.amount / RATE)}）`), `匯率：¥100 = NT$${(RATE * 100).toFixed(2)}（${CONFIG.rateDate}）`].join('\n');
    try { await navigator.clipboard.writeText(lines); ctx.toast('已複製，貼到 LINE 群組吧', STK.yay); } catch { ctx.confirm({ text: lines, ok: '好', img: STK.read }); }
  };
  const mine = transfers.filter(t => t.from === me || t.to === me), rest = transfers.filter(t => t.from !== me && t.to !== me);
  const Tx = t => html`<div class=${'tx' + (t.from === me || t.to === me ? ' mine' : '')} key=${t.from + t.to}>
    <${Av} id=${t.from} /><span class="arr">→</span><${Av} id=${t.to} /><div class="names"><b>${nameOf(t.from)}</b> 給<br /><b>${nameOf(t.to)}</b></div>
    <div class="v">${amt(t.amount)}<div class="xs mute" style="font-family:var(--sans);font-weight:400">≈ ${money(t.amount * 100, other(cur))}</div></div>
    <button class="mini" onClick=${() => ctx.confirm({ text: `${nameOf(t.from)} 已經把 NT$${fmt(t.amount)} 給 ${nameOf(t.to)} 了嗎？\n按下後會記成一筆「清算付款」。`, ok: '已付清', img: STK.coin,
      onOk: () => { ctx.act.saveEntry({ id: newId(), type: 'transfer', at: Date.now(), by: me, upd: Date.now(), title: '清算付款', from: t.from, to: t.to, currency: 'TWD', amount: t.amount, date: today(), settle: true }); ctx.toast('收到，帳清了一筆', STK.cheer); } })}>已付</button></div>`;
  return html`<div class="page">
    <div class="card" style="text-align:center;background:var(--lime);border-color:var(--lime)">
      <img src=${transfers.length ? STK.calc : STK.cheer} alt="" style="width:120px;margin:0 auto" />
      <div class="serif" style="font-size:18px;color:var(--navy)">${transfers.length ? `只要 ${transfers.length} 筆轉帳，全部結清` : S.count ? '全部結清了，大家都是好朋友' : '還沒有帳可以算'}</div>
      <div class="sm ink2" style="margin:2px 0 12px">已經幫大家抵銷互欠，算出最少筆數</div>
      <button class="btn warm" onClick=${() => { ctx.act.pressSettle(); ctx.open({ k: 'reveal' }); }}>🎉 大清算・看傲人成績</button></div>
    ${transfers.length > 0 && html`<div class="sec"><div class="sec-h"><h2>誰要給誰<span class="en">Transfers</span></h2><button class="link" onClick=${copy}>複製到 LINE</button></div>
      <div class="card">${[...mine, ...rest].map(Tx)}</div></div>`}
    <div class="sec"><div class="sec-h"><h2>每個人的餘額<span class="en">Balances</span></h2><span class="xs mute">綠＝該收　紅＝該付出</span></div>
      <div class="card">${rows.map(([id, v]) => html`<div class="bal" key=${id}><${Av} id=${id} /><div class="grow"><div class="sm">${nameOf(id)}${id === me ? html`<span class="tag ok">我</span>` : ''}${S.fundHeld[id] >= 100 ? html`<span class="tag">含保管公費 ${money(S.fundHeld[id], cur)}</span>` : ''}</div>
        <div class="bar"><i style=${`${v >= 0 ? 'left:50%' : 'right:50%'};width:${(Math.abs(v) / mx) * 50}%;background:var(--${v >= 0 ? 'plus' : 'minus'})`}></i></div></div>
        <div class=${'v ' + (v > 0 ? 'plus' : v < 0 ? 'minus' : 'mute')}>${v > 0 ? '+' : ''}${v === 0 ? '打平' : amt(v)}</div></div>`)}</div></div>
    <button class="btn ghost" style="margin-top:14px" onClick=${() => ctx.open({ k: 'transfer' })}>登記私下轉帳／借還款（選填）</button>
  </div>`;
}

// ───────── 分頁：我的 ─────────
function MeTab({ ctx }) {
  const { S, me, cur, all } = ctx;
  const mineP = all.filter(e => e.type === 'personal' && e.owner === me && !e.deleted).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.at - a.at));
  const cats = CATS.map(c => [c.icon + ' ' + c.name, (S.spentByCat[me][c.id] || 0) + (S.personalByCat[me][c.id] || 0)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
  return html`<div class="page">
    <div class="card row"><${Av} id=${me} size=${64} /><div class="grow"><div class="serif" style="font-size:20px;color:var(--navy)">${nameOf(me)}</div><div class="sm mute">記了 ${S.recorded[me]} 筆帳</div></div>
      <button class="mini" onClick=${() => ctx.open({ k: 'who' })}>換人</button></div>
    <div class="card"><div class="row"><img src=${STK.chart} alt="" style="width:84px;margin:-4px 0" /><div><div class="sm ink2">我這趟的旅費</div><div class="num" style="font-size:26px;font-weight:700;color:var(--navy)">${money(S.spent[me] + S.personal[me], cur)}</div><div class="xs mute">≈ ${money(S.spent[me] + S.personal[me], other(cur))}</div></div></div>
      <div class="stat3" style="margin-top:10px"><div><b>${money(S.spent[me], cur)}</b><span>團體分攤</span></div><div><b>${money(S.personal[me], cur)}</b><span>個人花費</span></div><div><b>${money(S.paid[me], cur)}</b><span>先墊出去</span></div></div>
      ${cats.length > 0 && html`<div style="margin-top:14px"><${Bars} rows=${cats} cur=${cur} /></div>`}</div>
    <div class="sec"><div class="sec-h"><h2>個人記帳<span class="en">Just me</span></h2><button class="link" onClick=${() => ctx.open({ k: 'personal' })}>＋ 記一筆</button></div>
      ${mineP.length ? html`<div class="list">${mineP.map(e => html`<${EntryRow} e=${e} ctx=${ctx} key=${e.id} />`)}</div>`
        : html`<div class="card row"><img src=${STK.shop} alt="" style="width:86px" /><div class="sm ink2">自己買的藥妝、伴手禮記在這裡。<br />只有你看得到，不會算進團體帳。</div></div>`}</div>
    <div class="sec"><div class="list">
      <button class="item" onClick=${() => ctx.open({ k: 'activity' })}><div class="ico">🐾</div><div class="grow"><div class="t">活動紀錄</div><div class="s">誰新增、修改、刪除了什麼</div></div><span class="mute">›</span></button>
      <button class="item" onClick=${() => ctx.open({ k: 'transfer' })}><div class="ico tr">🤝</div><div class="grow"><div class="t">登記轉帳／借還款</div><div class="s">私下借錢想留紀錄再用</div></div><span class="mute">›</span></button>
    </div></div>
    <div class="credit"><img src="assets/ktw-badgemark-slate.png" alt="KTeystoneWorks" /><div class="wm">KTeystoneWorks</div>出品・設計　柯騰<br />匯率鎖定 ¥100 = NT$${(RATE * 100).toFixed(2)}（${CONFIG.rateDate}）<br />${ctx.store.cloud ? (ctx.store.status === 'online' ? '☁︎ 已連線，全員同步中' : '☁︎ 連線中斷，恢復後自動同步') : '單機試用模式'}</div>
  </div>`;
}

// ───────── 你是誰 ─────────
function WhoAmI({ onPick, current, onClose }) {
  const [v, setV] = useState(''), [bad, setBad] = useState(false);
  const hit = P.find(p => p.name === v.replace(/\s+/g, ''));
  const go = () => { if (hit) onPick(hit.id); else setBad(true); };
  return html`<div class="whoami">
    <img class="m" src=${hit ? STK.yay : bad ? STK.think : STK.hi} alt="" /><h1>${CONFIG.appName}</h1>
    <p class="ink2" style="margin-top:4px">${current ? '要換成誰？請輸入全名' : '第一次來？輸入你的全名認領帳號'}</p>
    <form class="claim" onSubmit=${e => { e.preventDefault(); go(); }}>
      <input class="fld" placeholder="輸入姓名（要跟名單一模一樣）" value=${v} autocomplete="off" autocapitalize="off" enterkeyhint="go" onInput=${e => { setV(e.target.value); setBad(false); }} />
      ${hit ? html`<div class="claimed"><${Av} id=${hit.id} size=${72} /><div><b>${hit.name}</b><span>找到你了！這是你的專屬頭像</span></div></div>`
        : html`<p class=${'sm ' + (bad ? 'minus' : 'mute')} style="min-height:22px;margin-top:10px">${bad ? '名單裡沒有這個名字，檢查一下有沒有錯字' : '認領後這支手機會記住你，之後點開就能直接記帳'}</p>`}
      <button class="btn" style="margin-top:14px" disabled=${!v.trim()}>${hit ? '就是我，開始記帳' : '認領帳號'}</button>
    </form>
    ${current && html`<button class="btn ghost" style="margin-top:10px" onClick=${onClose}>不換了</button>`}
    <div class="credit"><img src="assets/ktw-badgemark-slate.png" alt="KTeystoneWorks" /><div class="wm">KTeystoneWorks</div>出品・設計　柯騰</div></div>`;
}

// ───────── App ─────────
function App() {
  const [, force] = useState(0);
  const ref = useRef(null);
  if (!ref.current) ref.current = createStore({ dbUrl: CONFIG.dbUrl, tripId: CONFIG.tripId, onChange: () => force(x => x + 1) });
  const store = ref.current;
  const [me, setMeS] = useState(() => { const v = lsGet('hym:me', ''); return PM[v] ? v : ''; });
  const [cur, setCurS] = useState(() => lsGet('hym:cur', 'TWD'));
  const [tab, setTab] = useState('home');
  const [sheet, setSheet] = useState(null), [dlg, setDlg] = useState(null), [toast, setToast] = useState(null);
  const [seen, setSeen] = useState(() => Number(lsGet('hym:seen', '0')));
  const all = useMemo(() => Object.entries(store.entries || {}).map(([id, e]) => norm({ ...e, id })).filter(Boolean), [store.entries]);
  const S = useMemo(() => summarize(all, P, RATE), [all]);
  const unread = useMemo(() => Object.values(store.logs || {}).some(l => l.at > seen && l.by !== me), [store.logs, seen, me]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2200); return () => clearTimeout(t); }, [toast]);
  useEffect(() => { window.scrollTo(0, 0); }, [tab]);

  const log = (text, eid) => { const id = newId(); return { ['logs/' + id]: { id, at: Date.now(), by: me, text, ...(eid ? { eid } : {}) } }; };
  const label = e => `「${meta(e).title}」${orig(entryAmount(e), e.currency)}`;
  const act = {
    saveEntry(e, prev) {
      let text;
      if (!prev) text = (e.type === 'fundIn' ? `收了公費 ${orig(entryAmount(e), e.currency)}（${Object.keys(e.shares).length} 人，${nameOf(e.collector)} 保管）` : e.type === 'transfer' ? `登記${e.title}：${nameOf(e.from)} → ${nameOf(e.to)} ${orig(e.amount, e.currency)}` : e.type === 'personal' ? null : e.treat ? `請客啦！${label(e)}，請了 ${e.people.length} 人` : `新增${e.fund ? '公費支出' : ''}${label(e)}`);
      else {
        const ch = [];
        if (prev.title !== e.title) ch.push(`品名 ${prev.title}→${e.title}`);
        if (entryAmount(prev) !== entryAmount(e) || prev.currency !== e.currency) ch.push(`金額 ${orig(entryAmount(prev), prev.currency)}→${orig(entryAmount(e), e.currency)}`);
        if (payerOf(prev) !== payerOf(e) || !!prev.fund !== !!e.fund) ch.push(`付款人 ${prev.fund ? '公費' : nameOf(prev.payer)}→${e.fund ? '公費' : nameOf(e.payer)}`);
        if (JSON.stringify(prev.shares) !== JSON.stringify(e.shares)) ch.push('分攤方式');
        if (!!prev.treat !== !!e.treat) ch.push(e.treat ? '改成請客' : '取消請客');
        if (prev.date !== e.date) ch.push(`日期 ${prev.date}→${e.date}`);
        text = e.type === 'personal' ? null : `修改了${label(e)}${ch.length ? '：' + ch.join('、') : ''}`;
      }
      store.write({ ['entries/' + e.id]: e, ...(text ? log(text, e.id) : {}) });
      if (e.type !== 'transfer' || !e.settle) setToast({ text: prev ? '改好了' : e.treat ? '請客記下來了，帥！' : '記下來了', img: e.treat ? STK.heart : STK.yay });
    },
    removeEntry(e) { store.write({ [`entries/${e.id}/deleted`]: true, [`entries/${e.id}/upd`]: Date.now(), ...(e.type === 'personal' ? {} : log(`刪除了${label(e)}`, e.id)) }); setToast({ text: '已刪除', img: STK.hide }); },
    dispute(e, text) { const did = newId(); store.write({ [`entries/${e.id}/disputes/${did}`]: { by: me, at: Date.now(), text, status: 'open' }, ...log(`對${label(e)}有異議：${text}`, e.id) }); setToast({ text: `已通知 ${nameOf(e.by)}`, img: STK.shock }); },
    resolve(e, did, status, reply) { store.write({ [`entries/${e.id}/disputes/${did}/status`]: status, [`entries/${e.id}/disputes/${did}/reply`]: (reply || '').trim() || null, [`entries/${e.id}/disputes/${did}/doneAt`]: Date.now(),
      ...log(`${status === 'accepted' ? '接受了' : '決定維持原樣，回覆'} ${nameOf(e.disputes[did].by)} 對${label(e)}的異議${reply ? '：' + reply.trim() : ''}`, e.id) }); },
    pressSettle() { const recent = Object.values(store.logs || {}).some(l => l.by === me && l.kind === 'settle' && Date.now() - l.at < 3600e3); if (!recent) { const id = newId(); store.write({ ['logs/' + id]: { id, at: Date.now(), by: me, kind: 'settle', text: '按下了大清算，偷看了傲人成績' } }); } },
  };
  const setMe = id => { const first = !Object.values(store.logs || {}).some(l => l.by === id); lsSet('hym:me', id); setMeS(id);
    if (first) { const lid = newId(); store.write({ ['logs/' + lid]: { id: lid, at: Date.now(), by: id, text: '加入了帳本' } }); } };
  const ctx = { store, me, cur, all, S, act, open: setSheet, confirm: setDlg, toast: (text, img) => setToast({ text, img }) };

  if (!me) return html`<${WhoAmI} onPick=${setMe} />`;
  if (sheet && sheet.k === 'who') return html`<${WhoAmI} current=${me} onPick=${id => { setMe(id); setSheet(null); }} onClose=${() => setSheet(null)} />`;
  const close = () => setSheet(null);
  const TABS = [['home', '帳本', I.book], ['fund', '公費', I.pouch], null, ['settle', '結算', I.scale], ['me', '我的', I.me]];
  return html`
    <header class="top"><img src=${STK.coin} alt="" style="width:42px;margin:-4px -2px -4px -4px" />
      <div class="grow"><h1 class="ell">${CONFIG.appName}</h1><div class="by">KTEYSTONEWORKS</div></div>
      <div class="pill" role="group" aria-label="顯示幣別">${['TWD', 'JPY'].map(c => html`<button class=${cur === c ? 'on' : ''} onClick=${() => { setCurS(c); lsSet('hym:cur', c); }}>${sym(c)}</button>`)}</div>
      <button class="iconbtn" aria-label="活動紀錄" onClick=${() => { const t = Date.now(); setSeen(t); lsSet('hym:seen', String(t)); setSheet({ k: 'activity' }); }}>${I.bell}${unread && html`<i class="dot"></i>`}</button></header>
    ${tab === 'home' && html`<${Home} ctx=${ctx} />`}${tab === 'fund' && html`<${FundTab} ctx=${ctx} />`}${tab === 'settle' && html`<${SettleTab} ctx=${ctx} />`}${tab === 'me' && html`<${MeTab} ctx=${ctx} />`}
    <nav class="tabs">${TABS.map(t => t ? html`<button key=${t[0]} class=${tab === t[0] ? 'on' : ''} onClick=${() => setTab(t[0])}>${t[2]}${t[1]}</button>`
      : html`<button key="add" aria-label="記一筆" onClick=${() => setSheet(tab === 'fund' ? { k: 'add', preset: { fund: true } } : { k: 'add' })}><span class="key">${I.key}</span><span class="keylbl">記一筆</span></button>`)}</nav>
    ${sheet && sheet.k === 'add' && html`<${AddSheet} key=${(sheet.edit && sheet.edit.id) || 'new'} ctx=${ctx} edit=${sheet.edit} preset=${sheet.preset} onClose=${close} />`}
    ${sheet && sheet.k === 'fundIn' && html`<${FundInSheet} ctx=${ctx} edit=${sheet.edit} onClose=${close} />`}
    ${sheet && sheet.k === 'transfer' && html`<${TransferSheet} ctx=${ctx} edit=${sheet.edit} onClose=${close} />`}
    ${sheet && sheet.k === 'personal' && html`<${PersonalSheet} key=${(sheet.edit && sheet.edit.id) || 'new'} ctx=${ctx} edit=${sheet.edit} onClose=${close} />`}
    ${sheet && sheet.k === 'detail' && html`<${DetailSheet} key=${sheet.id} ctx=${ctx} id=${sheet.id} onClose=${close} />`}
    ${sheet && sheet.k === 'activity' && html`<${ActivitySheet} ctx=${ctx} onClose=${close} />`}
    ${sheet && sheet.k === 'reveal' && html`<${RevealSheet} ctx=${ctx} onClose=${close} />`}
    ${dlg && html`<div class="veil" style="z-index:70;align-items:center" onClick=${e => e.target === e.currentTarget && setDlg(null)}><div class="dialog">${dlg.img && html`<img src=${dlg.img} alt="" />`}<p>${dlg.text}</p>
      <div class="two">${dlg.onOk && html`<button class="btn ghost sm2" style="width:100%" onClick=${() => setDlg(null)}>取消</button>`}<button class="btn sm2" style=${'width:100%' + (dlg.onOk ? '' : ';grid-column:1/-1')} onClick=${() => { const f = dlg.onOk; setDlg(null); f && f(); }}>${dlg.ok || '好'}</button></div></div></div>`}
    ${toast && html`<div class="toast" role="status">${toast.img && html`<img src=${toast.img} alt="" />`}${toast.text}</div>`}`;
}
render(html`<${App} />`, document.getElementById('app'));

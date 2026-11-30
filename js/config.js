// ────────────────────────────────────────────────────────────
//  你還願意還錢嗎？ — 設定檔
//  要改名單、匯率、雲端連線，只需要改這個檔案。
// ────────────────────────────────────────────────────────────
export const CONFIG = {
  appName: '你還願意還錢嗎？',
  tripName: '日本出團帳本',

  // ★ 雲端同步：把 Firebase Realtime Database 的網址貼在這裡（見 README）。
  //   留空 = 單機試用模式（資料只存在這支手機）。
  dbUrl: 'https://huan-qian-default-rtdb.asia-southeast1.firebasedatabase.app',
  // 帳本代號：同一個資料庫可放多本帳，改代號就是一本全新的帳。
  tripId: 'japan-2026',

  // 匯率鎖定：2026/11/29 當日中間價，1 日圓 = 0.2068 新台幣。
  rate: 0.2068,
  rateDate: '2026/11/29',

  // 成員名單（id 請勿更動；名字打錯可以直接改 name）
  people: [
    { id: 'p01', name: '柯騰' },
    { id: 'p02', name: '劉承翰' },
    { id: 'p03', name: '劉齡煜' },
    { id: 'p04', name: '吳依安' },
    { id: 'p05', name: '韋翔騫' },
    { id: 'p06', name: '張芷藍' },
    { id: 'p07', name: '張集嘉' },
    { id: 'p08', name: '朱軒立' },
    { id: 'p09', name: '李品頤' },
    { id: 'p10', name: '李襄君' },
    { id: 'p11', name: '林佳儀' },
    { id: 'p12', name: '林季妏' },
    { id: 'p13', name: '林旻毅' },
    { id: 'p14', name: '胡悅愉' },
    { id: 'p15', name: '蘇宗平' },
    { id: 'p16', name: '譚際豪' },
    { id: 'p17', name: '郭彥均' },
    { id: 'p18', name: '陳昱' },
    { id: 'p19', name: '陸定祥' },
    { id: 'p20', name: '馮宥筌' },
  ],
};

// 分類與日本常見費用預設（圖片卡）
export const CATS = [
  { id: 'food', name: '餐飲', icon: '🍜', presets: [
    ['🍙', '早餐'], ['🍱', '午餐'], ['🍽️', '晚餐'], ['🍜', '拉麵'], ['🍣', '壽司'], ['🥩', '燒肉'],
    ['🏮', '居酒屋'], ['🍛', '定食'], ['🍤', '天婦羅'], ['🐙', '章魚燒'], ['🍰', '咖啡甜點'],
    ['🏪', '便利商店'], ['🥤', '飲料・販賣機'], ['🍺', '酒'], ['🛒', '超市'],
  ] },
  { id: 'transit', name: '交通', icon: '🚄', presets: [
    ['🚄', '新幹線'], ['🚃', 'JR・電車'], ['🚇', '地鐵'], ['🚌', '巴士'], ['🚕', '計程車'],
    ['💳', 'Suica 儲值'], ['✈️', '機場快線'], ['🎫', '周遊券'], ['🚗', '租車'], ['⛽', '加油'],
    ['🛣️', '過路費 ETC'], ['🅿️', '停車費'], ['🧳', '寄物櫃'],
  ] },
  { id: 'stay', name: '住宿', icon: '🏨', presets: [
    ['🏨', '飯店'], ['🏡', '民宿'], ['♨️', '溫泉旅館'], ['🧾', '住宿稅・入湯稅'], ['🧺', '洗衣'],
  ] },
  { id: 'ticket', name: '門票', icon: '⛩️', presets: [
    ['⛩️', '神社寺廟拜觀'], ['🎢', '樂園'], ['🖼️', '美術館・博物館'], ['🗼', '展望台'],
    ['♨️', '泡湯・錢湯'], ['👘', '和服體驗'], ['🎟️', '活動門票'], ['🔖', '御守・御朱印'],
  ] },
  { id: 'shop', name: '購物', icon: '🛍️', presets: [
    ['💊', '藥妝'], ['🎁', '伴手禮'], ['👕', '服飾'], ['📷', '電器'], ['🧸', '扭蛋・夾娃娃'],
    ['📚', '書・文具'], ['🧴', '生活雜貨'],
  ] },
  { id: 'other', name: '其他', icon: '🧩', presets: [
    ['📶', '網卡・eSIM'], ['📦', '行李宅配'], ['🩹', '保險'], ['🏥', '藥品・看診'], ['🪙', '香油錢'], ['🧩', '其他'],
  ] },
];
export const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));

// 吉祥物貼圖
const S = n => `assets/stickers/${n}.webp`;
export const STK = {
  hi: S('a1'), cheer: S('a2'), proud: S('a3'), run: S('a4'), love: S('a5'), music: S('a6'),
  shock: S('a7'), lol: S('a8'), read: S('a9'),
  yay: S('b1'), heart: S('b2'), hide: S('b3'), gasp: S('b4'), look: S('b5'), sleep: S('b6'),
  peek: S('b7'), go: S('b8'), think: S('b9'),
  coin: S('c1'), rich: S('c2'), wallet: S('c3'), piggy: S('c4'), calc: S('c5'), chart: S('c6'),
  shop: S('c7'), fly: S('c8'), bag: S('c9'),
  smirk: S('d1'), shrug: S('d2'), facepalm: S('d3'), haha: S('d4'), boba: S('d5'), cool: S('d6'), clap: S('d7'), mask: S('d8'), meh: S('d9'),
  jump: S('e1'), omg: S('e2'), fire: S('e3'), gold: S('e4'), cry: S('e5'), busy: S('e6'), dead: S('e7'), bigheart: S('e8'), king: S('e9'),
  mega: S('f1'), idea: S('f2'), sick: S('f3'), party: S('f4'), gym: S('f5'), rain: S('f6'), chef: S('f7'), book: S('f8'), beer: S('f9'),
  detective: S('g1'), grad: S('g2'), headset: S('g3'), hike: S('g4'), globe: S('g5'), paint: S('g6'), plant: S('g7'), chest: S('g8'), zen: S('g9'),
};

// 你還願意還錢嗎？ — 出品 KTeystoneWorks · 設計 柯騰
import { html, render, useState, useEffect, useMemo, useRef } from './vendor/preact-htm.js?v=43';
import { CONFIG, CATS, CAT, STK } from './config.js?v=43';
import { createStore, newId, bookKeyOf, checkBook } from './store.js?v=43';
import { avatarSVG } from './avatars.js?v=43';
import { iconSVG } from './icons.js?v=43';
import { toCents, splitEqual, splitItems, effects, summarize, settle, norm, payMap, payersOf, debts, pairsOf, allPairs, claimsOf } from './calc.js?v=43';

// ───────── 小工具 ─────────
const P = CONFIG.people, PM = Object.fromEntries(P.map(p => [p.id, p])), IDS = P.map(p => p.id), RATE = CONFIG.rate;
const nameOf = id => (id === 'fund' ? '公費' : PM[id] ? PM[id].name : '？');
const sym = c => (c === 'JPY' ? '¥' : 'NT$');
const fmt = n => Math.round(n).toLocaleString('en-US');
const orig = (amt, cur) => sym(cur) + fmt(amt);
const conv = (cents, cur) => (cur === 'JPY' ? cents / 100 : (cents / 100) * RATE);
const money = (cents, cur) => (cents < 0 ? '−' : '') + sym(cur) + fmt(Math.abs(conv(cents, cur)));
const other = c => (c === 'JPY' ? 'TWD' : 'JPY');
const buzz = p => { try { if (navigator.vibrate) navigator.vibrate(p); } catch { /* 這支手機不支援震動 */ } };
if (typeof document !== 'undefined') document.addEventListener('click', e => { if (e.target.closest && e.target.closest('button, a, .item')) buzz(7); }, true);
// 數字變動時用滾動的方式跳到新值（0.24 秒）
function Num({ c, cur }) {
  const [v, setV] = useState(c), from = useRef(c);
  useEffect(() => { const a = from.current, b = c; if (a === b) return; const t0 = performance.now(); let raf;
    const step = t => { const k = Math.min(1, (t - t0) / 240), e = 1 - Math.pow(1 - k, 3); setV(k < 1 ? Math.round((a + (b - a) * e) / 100) * 100 : b); if (k < 1) raf = requestAnimationFrame(step); else from.current = b; };
    raf = requestAnimationFrame(step); return () => { cancelAnimationFrame(raf); from.current = b; }; }, [c]);
  return money(v, cur);
}
// 犀牛的碎碎念：動作完成時，跟著通知冒一句話
const SAY = {
  owe: ['養心殿是柯騰自封的。你的「下次還」也是自封的。', '偷看程式碼也不會讓欠款變少，昱哥哥試過了。', '這筆已列入永安宮八卦排程，週五播出。', '你會還錢吧？', '我是可以相信你的吧？', '你不會跟季妏一樣欠了一年又一年吧？', '帳我記著了，跑不掉的。', '全永安宮都知道，只有你以為自己藏得很好。', '你就是看起來會還完的人。',
    '有些帳你會忘記。沒關係，我幫你記著。', '不付錢可以吃的嗎？', '回永安宮之前要還清喔，養心殿的合照會看著你。', '你下次沒錢的時候，可以說出來嗎？', '債主好感度 −5。還錢可以加回來。', '柯騰信任值 50。不要讓它掉。',
    '連民主、自由、平等三隻貓都知道你欠錢。', '施明宏已經在永安宮玄關講這件事了。', '不還的話，軒立週三晚上免費幫你「看牙」。', '薛西佛斯推石頭，你推還款日。', '解鎖物件：欠條 ★★。',
    '你欠了誰？——柯騰的第一句一定是這個。', '這筆會被翻舊帳，澎湖工作坊等級的那種。', ],
  lend: ['你今天的柯騰懶惰值：0。太勤勞了。', '墊錢的人，平等願意讓你抱三秒。', '他們會還錢吧？', '放心，我幫你盯著他們。', '誰欠你的，我都記得。', '還不還得了，我都罩你。', '朋友欠錢，我會幫記。', '你是這個團的柯騰，默默印了很多張卡片的那種。', '最心動的不一定最會還錢。',
    '夠用就好。但該收的還是要收。', '先付錢的人，在永安宮有免死金牌。', '他們跑不掉的，名單在養心殿裱起來了。', '你這種人，阿嬤會多包兩顆肉粽給你。', '全員好感度 +5。',
    '債主大人請進養心殿喝一杯。', '要催的話，請施明宏講一次就全永安宮都知道了。', '旻公子會說：就墊吧。你也真的墊了。', '恭喜取得稱號：金幣國王（好的那種）。'],
  food: ['你說你只吃了一碗粉？', '這頓比曉瑞的菜安全多了吧。', '吃飽了嗎？阿嬤說要喝紅豆湯。', '比「郭巧娘氣炸妙手一百道」好吃嗎？', '雪娥密藏養樂多布丁控肉，日本吃不到的。', '好吃嗎？好吃就值得，不好吃也要還錢。',
    '柯騰會說：這是我這輩子吃過最有創意的一餐。', '民主聞到會跳上桌，還好牠在永安宮。', '吃素的舉手，慢餉蔬食的帳另外算。', '這家可以列入巷弄百科了。', '飯後去 Nonsense Bar？這裡沒有，先欠著。'],
  ack: ['我是可以相信你的吧？', '看過就算數囉。', '你會還錢吧？', '謝謝。我知道你會看完。', '你就是看起來會看完的人。', '很好，沒有敷衍我。', '記錄人好感度 +5。', '你看得比旻公子寫論文還快。', '自由破例讓你摸了一下頭。'],
  dispute: ['你說你只吃了一碗粉？', '有話好好說，我幫你傳達。', '我們要好好聊聊。', '你想說什麼？說出來比較好。', '簡單比較好懂，寫清楚他才會改。', '這不是吵架，這是哲學討論。', '陳昱看到異議大概只會回一個字：煩。',
    '理性派跟感性派，又對上了。', '建議移駕養心殿，喝一杯再談。', '兄弟會裂解值 +1。還在安全範圍。', '先問怎麼改比較好。——陳昱式回答'],
  repay: ['還錢速度比旻公子畢業快多了。', '這筆結局已解鎖，不用讀檔。', '看吧，我就說可以相信你。', '還錢的人最帥了。', '這筆清了，一身輕。', '沒有人欠錢了。連那個本來會欠的，也都好好的。', '恭喜解鎖結局：眾生圓滿。', '他點頭，你也點頭，沒有再多說。',
    '從債主變成朋友，只花了你幾天。', '全員好感度 +10。', '平等滾過來讓你抱。', '恭喜解鎖結局：獨善其身（無債版）。', '這段可以寫進後日談了。'],
  treat: ['請客的人說話最大聲。', '大家快說謝謝！', '恭喜解鎖隱藏結局：請客的人。', '你今天就是永安宮的柯騰。', '這張要裱起來，放在養心殿。', '阿嬤說：好，他是這個家了。', '全員好感度 +20，愛意值爆表。', '民主決定今晚坐你腳上。'],
  fund: ['公費我看著，一毛都不會少。', '大家的錢，要花在刀口上。', '陳昱管錢，就像他打洗衣機一樣專心。', '協會凝聚力 +1。', '管錢的人最辛苦，記得謝謝他。', '夠用就好。——柯騰', '監事表示：煩。但還是會發款。',
    '這筆有進帳，施明宏不用到處問了。', '協會庶務值 +1。'],
  personal: ['小石頭牙醫表示：買可以，甜的吃完要刷牙。', '難得來一次，買！', '自己的錢自己花，我不管你。', '我可以買一個就好嗎？——不行，多買幾個。', '這不是花錢，這是「看見的能力」。', '行李箱還裝得下嗎？阿呱說飛船可以載。', '最心動的不一定最適合，但先買再說。',
    '回去送給阿嬤，她會多煮一鍋紅豆湯。', '柯騰算過劃不來。旻公子說：就買吧。', '記得幫留守永安宮顧貓的曉瑞帶一份。', '三隻貓的罐罐有買嗎？', '心動（火）+10，契合（土）晚點再說。'],
  draft: ['先放我這，晚上記得回來分。', '收據我顧著，你先去玩。', '拖延是當代知識分子的精神症狀。晚上再分沒關係。', '該生展現了極強的時間管理創造性。', '旻公子拖了五年都畢業了，你今晚分得完。', '解鎖物件：收據 ★。'],
  tax: ['正本要留著，過海關要看。', '收據跟商品放一起，別拆封。', '那箱子是特地選的，包裝是有意義的，不要拆。', '機場先過海關再託運喔。', '退稅退得好，回家紅豆湯喝到飽。', '可以丟嗎？——不行，軒立會炸。'],
  del: ['好，當作沒發生過。', '算了，丟吧。', '這一輪不算，重來。', '刪掉了。但我記得。', '讀檔重來，選另一個選項。'],
  ok: ['存好了，放心。', '收到，交給我。', '有些事你會記錯。沒關係，我幫你記著。', '你記帳的樣子，很有秘書長的氣勢。', '今天也是認真記帳的一天。', '協會認識你，帳本也認識你。', '飛船今晚會來，但帳要先記完。',
    '存檔完成。這條線還沒走到結局。', '柯騰懶惰值 −1，因為你自己記了。', '找柯騰永遠是最強選項，但記帳要自己來。'],
};
// 本人專屬：登入的是這個人時，偶爾會抽到
const SAY_ME0 = {
  p01: ['理事長親自記帳，懶惰值歸零。', '養心殿的主人今天也很忙。'],
  p08: ['朱醫師，牙齒可以賒帳，這個不行。', '副理事長記帳，愛意值 +5。'],
  p11: ['阿呱，半人馬座那邊收日圓嗎？', '飛船來之前，帳要先清。'],
  p12: ['季妏，這次不會又一年了吧？', '薛西佛斯之女，今天石頭推到哪了？'],
  p13: ['旻公子，就記吧。', '公子今天沒躺沙發，還記帳，了不起。'],
  p17: ['秘書長出手，帳一定清楚。', '郭巧娘，今天不開氣炸鍋課嗎？'],
  p18: ['監事大人，洗衣機先放著，帳比較重要。', '吐槽王今天沒說「煩」，有進步。', '民主在永安宮等你的腳。'],
  p19: ['定祥，路且徐行，帳要快記。'],
};
// ───────── 犀牛圖鑑：每句台詞是一張卡，另有稀有的「劇情卡」；抽到就收進圖鑑 ─────────
const KLBL = { owe: ['欠錢的時候', 'look'], lend: ['幫人墊錢', 'coin'], food: ['吃飯', 'lol'], ack: ['看過新帳', 'read'], dispute: ['提出異議', 'shock'], repay: ['還錢・收錢', 'cheer'], treat: ['請客', 'heart'], fund: ['公費', 'piggy'], personal: ['個人花費', 'shop'], draft: ['先拍再分', 'sleep'], tax: ['退稅', 'wallet'], ppl: ['團員', 'hi'], del: ['刪除', 'hide'], ok: ['日常', 'yay'], me: ['本人專屬', 'proud'] };
const STORY0 = [
  ['s01', 'owe', '養心殿', '永安宮最大的那間房叫「養心殿」。\n誰封的？柯騰自己封的。\n進得去喝一杯代表信任值夠了。欠錢的人也進得去，只是坐的位子離門比較近。'],
  ['s02', 'lend', '找柯騰', '遊戲攻略寫得很清楚：遇到任何事，「找柯騰」永遠是最強選項。\n但有一個隱藏數值叫「柯騰懶惰值」，太高的時候他不會出手。\n所以今天先墊錢的人，等於幫全團把懶惰值扛掉了。'],
  ['s03', 'lend', '小石頭牙醫', '朱軒立跟柯騰合開了一間牙醫，本來要叫「跳鼠」。\n陳昱問：「為什麼是跳鼠不是倉鼠？」\n柯騰：「跳鼠比倉鼠帥。」\n後來還是改名叫「小石頭牙醫」。\n沒有人知道石頭哪裡比跳鼠帥，但招牌已經做好了。'],
  ['s04', 'food', '雪娥密藏養樂多布丁控肉', '屏東阿嬤的招牌菜：養樂多、布丁，加上控肉，一起熬。\n對，你沒看錯，三樣是同一鍋。\n柯騰的評語：「這是我這輩子吃過最有創意的控肉。」\n沒有人知道這句是不是稱讚。'],
  ['s05', 'food', '郭巧娘氣炸妙手一百道', '有人買了一台大氣炸鍋，要開一門哲學課。\n課名：「郭巧娘氣炸妙手一百道」。\n上課地點：永安宮客廳。\n目前開到第幾道，沒有人敢問。'],
  ['s06', 'tax', '可以丟嗎', '氣炸鍋寄到的時候，是大箱子套小箱子。\n有人問了一句：「箱子可以丟嗎？」\n對方炸了：「那箱子是我特地選的。包裝是有意義的。」\n從此永安宮沒有人敢丟任何箱子。免稅品的也是。'],
  ['s07', 'ack', '全永安宮都知道', '永安宮有一種現象叫「集體心照不宣」：當事人以為自己藏得很好，其實全場早就互看過一輪了。\n連三隻狗都知道。\n——哦，柯騰沒有狗。是民主、自由、平等三隻貓。'],
  ['s08', 'ok', '三隻貓的真心話', '民主對曉瑞說：「妳的菜還是有點恐怖，但我願意陪妳吃。」\n自由說：「我這輩子只給施明宏摸過頭。今天我給他舔一下手指。」\n平等說：「妳不在的時候我會找旻毅躺。但妳在的時候，妳第一順位。」\n三隻都很有原則。'],
  ['s09', 'dispute', '朋友殺人會幫埋嗎', '某次讀書會認真討論了這個問題。\n朱軒立：「會。」（一秒）\n陳昱：「先問怎麼埋比較好。」\n曉瑞：「我家後院夠大。」\n柯騰：「你殺了誰？」\n這個讀書會後來沒有結論，但大家更了解彼此了。'],
  ['s10', 'dispute', '就去吧', '永安宮的日常：柯騰拿出計算機，算了半天，結論是劃不來。\n旻公子躺在沙發上，肚子上還有一隻橘貓，只說了三個字：「就去吧。」\n然後大家就去了。\n每一次都是這樣。'],
  ['s11', 'draft', '時間管理創造性', '旻公子的碩士念了五年，陳昱念了四年。\n柯騰：「拖延是當代知識分子的精神症狀。」\n陳昱：「你是在給自己找藉口嗎。」\n柯騰：「對。」\n最後一次延畢申請，老師的評語是：「該生展現了極強的時間管理創造性。」'],
  ['s12', 'fund', '煩', '陳昱是協會監事，也是永安宮吐槽王。\n他的完整語言系統只有一個字：「煩。」\n高興的時候說煩，不高興的時候也說煩。\n他還有一項沒人看得懂的興趣：打洗衣機。\n但公費交給他，一毛都不會少。'],
  ['s13', 'repay', '八十六個結局', '《擱愛君一擺》總共有八十六個結局。\n其中最隱藏的一個叫「偷看程式碼的昱哥哥」——觸發條件是：按 F12。\n還錢沒有那麼難，只要按「還錢」就好。'],
  ['s14', 'repay', '偷看程式碼的昱哥哥', '這個結局的觸發方式是打開開發者工具偷看。\n畫面會跳出一句：「你以為你看的是程式碼……」\n這個 App 沒有藏結局。\n但如果你正在用 F12 找有沒有藏——有人會知道。'],
  ['s15', 'treat', '阿嬤的認證', '屏東阿嬤話很少，認可一個人的流程如下：\n一、多包兩顆肉粽。\n二、多煮一鍋紅豆湯。\n三、說一個字：「好。」\n請客的人，今天直接跳到第三步。'],
  ['s16', 'personal', '就這樣？', '有人花一年學寫程式，做出第一個作品：給她媽媽用的按摩排程系統。介面很醜，但跑得動。\n她媽媽看完說：「就這樣？」\n然後每天用。\n你買的東西帶回家，大概也會得到一樣的評語。'],
  ['s17', 'personal', '不付錢看不到', '讀書會上有人認真引用鄂蘭談勞動。\n陳昱吐槽：「鄂蘭那個年代沒有追劇的概念。」\n有人回：「不付錢看不到追劇。」\n陳昱第一次笑出聲。\n結論：付錢是很哲學的事。'],
  ['s18', 'ok', '施明宏的玄關', '施明宏晚上在西門町調酒，店名叫「Nonsense Bar 無心戒酒互助會」。\n他假裝在調酒沒在聽，其實全聽到了。\n隔天你一進永安宮玄關就會被攔下來——不管你想不想聽，他都會講完。\n這叫強制八卦。'],
  ['s19', 'owe', '無心戒酒互助會', '「無心戒酒」加上「互助會」，這個店名是施明宏跟柯騰一起取的。\n意思是：大家來互相幫忙，但沒有人真的想戒。\n聽起來跟「下次一定還」是同一個系統。'],
  ['s20', 'ok', '飛船今晚會來', '阿呱說：「飛船今晚會來。」\n設定上，她來自半人馬座，今年兩千五百歲。\n目前沒有人能證明這是假的。\n行李超重的人可以先去問她。'],
  ['s21', 'fund', '極光兩百張', '有一年協會去看極光。\n陳昱拍了兩百張照片。\n旻公子全程在發抖。\n有人看了三分鐘就哭了。\n還有人穿了自己縫的銀色斗篷。\n合照掛在養心殿，每個人都說自己那張拍得最醜。'],
  ['s22', 'ack', '看起來會看完的人', '有人被塞了一本很厚的書，問：「為什麼是我？」\n對方回：「妳就是看起來會看完的人。」\n這不算稱讚，但也沒辦法反駁。\n你剛剛看完了一筆帳。恭喜，你也是。'],
  ['s23', 'ok', '民主又在偷吃', '柯騰養了三隻貓，取名民主、自由、平等。\n於是永安宮每天都有人大喊：\n「民主又在偷吃！」\n「自由不要抓人！」\n「平等太胖了！」\n路過的鄰居一直以為這裡是什麼政治團體。', '', 'haha'],
  ['s24', 'fund', '柯騰的名片', '設定上，協會的人後來開了六個事業：協會、蔬食店、旅行社、牙醫、點心電商，還有一間食品公司。\n其中柯騰是「共同創辦人」的有五個。\n他的名片要印成摺頁。\n懶惰值是怎麼來的，現在你知道了。', '', 'busy'],
  ['s25', 'ok', '零點二秒', '這個 App 做到一半，理事長下了一道指示：\n「想做的事情，最好零點二秒就完成。」\n犀牛盡力了。\n目前最快紀錄是：打字，然後點兩下。\n剩下的零點二秒，卡在大家找不到手機。', '', 'omg'],
  ['s26', 'del', '被刪掉的感人卡', '這本圖鑑原本有一整套很感人的卡片，講主教、講燭台、講原諒。\n理事長看完只說了一句：「太說教了，全部都要好笑的。」\n於是它們被刪光了。\n這張卡是它們唯一的墓碑。', '', 'cry'],
  ['s27', 'owe', '預設二十人', 'App 剛上線時，公費請款每一筆都預設「全員二十人」。\n只有五個人吃的晚餐，要手動取消十五個人。\n取消到第十個的時候，有人選擇直接請客。\n這個 bug 活了一天，害死了很多耐心。', '', 'facepalm'],
  ['s28', 'tax', '一樣都不能少', '日本退稅新制有一條很狠：一張收據上的東西，在機場少一樣，整張不退。\n所以那包在飯店就被吃掉的餅乾，可能價值三千日圓。\n犀牛的建議：想吃的另外買一包，結帳分開。', '', 'detective'],
  ['s29', 'personal', '儘量買', '首頁有一句話：「加油，儘量買。難得來一次！」\n這句不是犀牛寫的，是理事長指定要放的。\n他的原話更直接。\n犀牛只負責把數字加起來，不負責勸你。', '', 'gold'],
  ['s30', 'ok', '犀牛的殼', '仔細看，這隻犀牛背上有一個龜殼。\n犀牛為什麼有殼？\n牠是犀牛還是烏龜？\n這個問題在協會存在很多年了，沒有人問過，牠自己也沒解釋。\n牠只是每天出來收帳。', '', 'zen'],
  ['s31', 'food', '喝一口先', '在 Nonsense Bar，不管你進門要講多嚴重的事，施明宏的第一句話永遠是：\n「喝一口先。」\n喝完那一口，事情通常就沒那麼嚴重了。\n或者你忘記要講什麼了。', '', 'beer'],
  ['s32', 'food', '一百種早餐', '《未來的你會懂我的瘋狂》有一百種開場，每一種的第一天早餐桌都長得不一樣。\n這一團有二十個人。\n「明天早餐吃什麼」目前有二十一種意見。\n多的那一種是陳昱的：「煩。」', '', 'chef'],
  ['s33', 'ack', '不要敷衍我', '讀書會現場：\n「這頁的康德，妳寫得太簡單了。」\n「簡單比較好懂啊。」\n「妳不要敷衍我。」\n這三句對話後來成為永安宮的萬用句型，適用於報告、分帳，以及誰去倒垃圾。', '', 'book'],
  ['s34', 'draft', '攻略是 AI 寫的', '《擱愛君一擺》八十六個結局的攻略，第一行寫著：「本攻略由 AI 系統性梳理。」\n這本圖鑑也是。\n這個 App 也是。\n理事長負責的部分是說：「不對，重做。」', '', 'headset'],
  ['s35', 'lend', '朝聖之路', '設定上，「路且徐行」旅行社有一條隱藏路線：西班牙朝聖之路。\n解鎖條件是：要先學西班牙文。\n這一趟日本的解鎖條件比較簡單：有護照，還有不要欠錢。', '', 'hike'],
  ['s36', 'treat', '戴王冠的人', '請客的人在這個 App 裡有一張專屬貼圖：戴王冠、披紅披風、站在石頭上。\n這張圖要請一次客才看得到。\n目前全團看過的人很少。\n犀牛沒有在暗示什麼。', '', 'king'],
  ['s37', 'repay', '英文片名', '《未來的你會懂我的瘋狂》需要一個英文名字。\n直翻是：Future You Will Understand My Madness.\n聽起來像一張很吵的專輯。\n目前還沒定案，但還錢的人有投票權。', '', 'cool'],
  ['s38', 'dispute', '永安宮在大馬路上', '永安宮在大馬路邊，車聲從來沒停過。\n在裡面吵架要用喊的，不然聽不到。\n所以永安宮的人講話都很大聲——不是在生氣，是習慣。\n提異議的時候，也請想像成這個音量。', '', 'mega'],
];
// 人物卡與本人台詞放在上鎖的資料庫裡（不在公開的程式碼中），連上帳本後才載入
let STORY = STORY0, SAY_ME = SAY_ME0, XSIG = '';
function setExtra(px) { const sig = px ? JSON.stringify(px) : ''; if (sig === XSIG) return; XSIG = sig;
  const st = px && px.story ? Object.values(px.story).filter(x => x && x[0] && x[2]) : [], ln = (px && px.lines) || {};
  STORY = STORY0.concat(st); SAY_ME = { ...SAY_ME0 }; for (const u of Object.keys(ln)) SAY_ME[u] = (SAY_ME0[u] || []).concat(Object.values(ln[u] || {})); CARDS.done = false; }
const hid = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return 'c' + (h >>> 0).toString(36); };
const CARDS = (() => { const m = {}; const add = (k, t, who) => { const id = hid(t); if (!m[id]) m[id] = { id, k, t, who }; };
  setTimeout(() => {}, 0); return { m, add }; })();
function buildCards() { if (CARDS.done) return CARDS.m; for (const k of Object.keys(SAY)) SAY[k].forEach(t => CARDS.add(k, t)); for (const u of Object.keys(SAY_ME)) SAY_ME[u].forEach(t => CARDS.add('me', t, u)); CARDS.done = true; return CARDS.m; }
const hnum = t => parseInt(hid(t).slice(1), 36);
/** 一筆帳／一則紀錄對某人來說是哪種動作（讀歷史紀錄用） */
function kindOfEntry(e, uid) {
  if (e.deleted) return '';
  if (e.type === 'personal') return e.owner === uid ? 'personal' : ''; if (e.type === 'draft') return e.by === uid ? 'draft' : ''; if (e.type === 'tax') return e.owner === uid ? 'tax' : '';
  if (e.by !== uid) return '';
  if (e.type === 'transfer') return 'repay'; if (e.type === 'fundIn' || e.fund) return 'fund'; if (e.type !== 'expense') return ''; if (e.treat) return 'treat';
  const d = effects(e, RATE).deltas[uid] || 0; return d < 0 ? 'owe' : d > 0 ? 'lend' : 'ok';
}
/** 從歷史紀錄推回這個人「應該抽過」哪些卡：同一筆帳永遠對應同一張，所以每支手機算出來都一樣 */
function historyCards(uid, entries, logs) {
  const out = {}, give = (k, seed, at) => { const pool = SAY[k] || SAY.ok, n = hnum(seed + uid); out[hid(pool[n % pool.length])] = at;
    if (n % 3 === 0) { const st = STORY.filter(x => x[1] === k); if (st.length) out[st[(n >>> 3) % st.length][0]] = at; }
    if (SAY_ME[uid] && n % 5 === 1) out[hid(SAY_ME[uid][(n >>> 2) % SAY_ME[uid].length])] = at;
    if (n % 4 === 3) { const pp = STORY.filter(x => x[1] === 'ppl'); if (pp.length) out[pp[(n >>> 4) % pp.length][0]] = at; }
    STORY.filter(x => x[4] === uid && x[0].startsWith('pc')).forEach(x => { if (!out[x[0]]) out[x[0]] = at; }); };
  for (const e of entries) { const k = kindOfEntry(e, uid); if (k) { give(k, e.id, e.at); if (e.cat === 'food' && hnum(e.id) % 3 === 0) give('food', e.id + 'f', e.at); } }
  for (const l of logs) { if (l.by !== uid) continue; const t = l.text || ''; const k = /看過|確認了/.test(t) ? 'ack' : /異議/.test(t) ? 'dispute' : /刪除/.test(t) ? 'del' : /發款|公費/.test(t) ? 'fund' : ''; if (k) give(k, l.id || String(l.at), l.at); }
  return out;
}
function cardsOf(uid, entries, logs) { const col = entries.find(e => e.id === 'col-' + uid); return { ...historyCards(uid, entries, logs), ...((col && col.got) || {}) }; }

// ── 成就：直接從帳本算出來，所以每個人（就算沒開過 App）都有，每支手機看到的也都一樣 ──
const ACH = [
  ['a01', 'hi', '團員證', '名單上有你。\n這是全圖鑑最好拿的一張，也是最重要的一張。', s => true],
  ['a02', 'look', '有被算到', '有人記帳的時候把你勾進去了。\n恭喜，你是有份的人。', s => s.inN >= 1],
  ['a03', 'yay', '第一筆', '你親手記下了第一筆帳。\n犀牛那天有偷偷哭。', s => s.rec >= 1],
  ['a04', 'book', '書記', '記了十筆以上。\n這個團沒有你，帳會是一團漿糊。', s => s.rec >= 10],
  ['a05', 'coin', '人體提款機', '幫別人先付了三次以上。\n你的錢包比你的嘴巴誠實。', s => s.lendN >= 3],
  ['a06', 'gold', '大債主', '幫別人先付了十次以上。\n建議回台灣後開一間當鋪。', s => s.lendN >= 10],
  ['a07', 'cheer', '會還錢的人', '你登記過還款。\n「你會還錢吧？」——會，而且有證據。', s => s.repay >= 1],
  ['a08', 'party', '錢回來了', '有人還你錢了。\n請截圖，這種事不是天天有。', s => s.recv >= 1],
  ['a09', 'king', '戴王冠的人', '你請過客。\n全團目前最稀有的物種之一。', s => s.treat >= 1],
  ['a10', 'bigheart', '被請客', '有人請你。\n請記得對方的臉，下次換你。', s => s.treated >= 1],
  ['a11', 'piggy', '公費有繳', '公費已繳。\n管理人看你的眼神很溫柔。', s => s.fund >= 1],
  ['a12', 'shop', '記帳魔人', '個人花費記了十筆以上。\n你知道自己花了多少，這需要勇氣。', s => s.personal >= 10],
  ['a13', 'wallet', '退稅戰士', '你存過退稅收據。\n那 10% 是你的尊嚴。', s => s.tax >= 1],
  ['a14', 'chef', '吃貨', '有份的餐飲超過五筆。\n來日本的正事你有在辦。', s => s.food >= 5],
  ['a15', 'sleep', '夜行性動物', '半夜十二點到五點還在記帳。\n是認真，還是睡不著，犀牛不問。', s => s.night >= 1],
  ['a16', 'shrug', '後悔藥', '你改過或刪過帳。\n人生不能重來，但帳可以。', s => s.fix >= 1],
  ['a17', 'clap', '有在看帳', '你按過「知道了」。\n已讀而且有回，稀有。', s => s.ack >= 1],
  ['a18', 'mega', '異議人士', '你提過異議。\n永安宮的音量，你有學到。', s => s.dispute >= 1],
  ['a19', 'heart', '連體嬰', '', s => s.pairN >= 5],
  ['a20', 'boba', '你說你只吃了一碗粉', '有一筆帳，你的份不到 ¥500。\n犀牛相信你。大概。', s => s.tiny >= 1],
  ['a21', 'chest', '大戶', '一次先付了三萬日幣以上。\n刷卡的手沒有抖，很帥。', s => s.big >= 1],
  ['a22', 'jump', '人氣王', '有份的帳超過十五筆。\n大家吃飯都想到你——或是你都在。', s => s.inN >= 15],
  ['a23', 'detective', '收藏家', '圖鑑收集超過三十張。\n你來日本到底是玩還是抽卡。', s => s.cards >= 30],
  ['a24', 'grad', '圖鑑大師', '圖鑑收集超過八十張。\n這份毅力拿去寫論文早就畢業了。', s => s.cards >= 80],
  ['t01', 'gold', '全團提款機', '全團幫別人墊最多錢的人。\n只有一位。請大家對他好一點。', s => s.topLend],
  ['t02', 'book', '首席書記', '全團記最多筆的人。\n只有一位。沒有他就沒有這本帳。', s => s.topRec],
  ['t03', 'king', '圖鑑王', '全團卡片最多的人。\n只有一位。目前。', s => s.topCards],
  ['g01', 'party', '全團：破五十筆', '全團一起記了五十筆分帳。\n這是大家一起解鎖的。', s => s.gExp >= 50],
  ['g02', 'fire', '全團：破一百筆', '全團一起記了一百筆分帳。\n到底買了什麼。', s => s.gExp >= 100],
  ['g03', 'globe', '全團：十五人到齊', '有十五個人以上親手記過帳。\n這個團是真的有在用。', s => s.gUsers >= 15],
  ['g04', 'beer', '全團：有人還錢了', '全團已經登記了十筆還款。\n「你還願意還錢嗎？」——願意。', s => s.gRepay >= 10],
];
function achStats(entries, logs, cardN) {
  const st = {}, z = () => ({ inN: 0, rec: 0, lendN: 0, lendAmt: 0, repay: 0, recv: 0, treat: 0, treated: 0, fund: 0, personal: 0, tax: 0, food: 0, night: 0, fix: 0, ack: 0, dispute: 0, tiny: 0, big: 0, pair: {}, pairN: 0, pairWho: '', cards: 0 });
  for (const p of P) st[p.id] = z(); const g = { gExp: 0, gRepay: 0 };
  for (const e of entries) { if (e.deleted) continue; const b = st[e.by];
    if (b && ['expense', 'transfer', 'personal', 'fundIn', 'tax'].includes(e.type)) { b.rec++; const h = new Date(e.at + 9 * 3600e3).getUTCHours(); if (h < 5) b.night++; }
    if (e.type === 'personal' && st[e.owner]) st[e.owner].personal++;
    if (e.type === 'tax' && st[e.owner]) st[e.owner].tax++;
    if (e.type === 'transfer') { g.gRepay++; if (st[e.from]) st[e.from].repay++; if (st[e.to]) st[e.to].recv++; }
    if (e.type === 'fundIn') for (const id of Object.keys(e.shares)) if (st[id]) st[id].fund++;
    if (e.type !== 'expense') continue; g.gExp++;
    let fx; try { fx = effects(e, RATE); } catch { continue; } const ppl = e.people.filter(id => st[id]);
    for (const id of ppl) { const s = st[id]; s.inN++; if (e.cat === 'food') s.food++; for (const o of ppl) if (o !== id) s.pair[o] = (s.pair[o] || 0) + 1; }
    if (!e.fund && !e.treat) for (const id of ppl) { const c = (fx.sharesC || {})[id] || 0; if (c > 0 && c < 50000) st[id].tiny++; }
    for (const id of Object.keys(fx.deltas)) { const s = st[id], d = fx.deltas[id]; if (!s) continue; if (d > 0) { if (e.treat) s.treat++; else { s.lendN++; s.lendAmt += d; if (d >= 3000000) s.big++; } } }
    if (e.treat) for (const id of ppl) if (!(fx.deltas[id] > 0)) st[id].treated++;
  }
  for (const l of logs) { const s = st[l.by]; if (!s) continue; const t = l.text || ''; if (/看過|確認了|知道了/.test(t)) s.ack++; else if (/異議/.test(t)) s.dispute++; else if (/刪除|修改|改了|更新/.test(t)) s.fix++; }
  let users = 0; const top = k => { let m = 0, w = ''; for (const p of P) { const v = st[p.id][k]; if (v > m) { m = v; w = p.id; } } return w; };
  for (const p of P) { const s = st[p.id]; if (s.rec) users++; s.cards = cardN[p.id] || 0; for (const o of Object.keys(s.pair)) if (s.pair[o] > s.pairN) { s.pairN = s.pair[o]; s.pairWho = o; } }
  const tl = top('lendAmt'), tr = top('rec'), tc = top('cards');
  for (const p of P) Object.assign(st[p.id], g, { gUsers: users, topLend: p.id === tl, topRec: p.id === tr, topCards: p.id === tc });
  return st;
}
/** 回傳 { uid: [成就 id…] } */
function achAll(entries, logs) { buildCards(); const cardN = {}; for (const p of P) { const c = cardsOf(p.id, entries, logs); cardN[p.id] = Object.keys(c).filter(id => CARDS.m[id] || STORY.some(x => x[0] === id)).length; }
  const st = achStats(entries, logs, cardN), out = {}; for (const p of P) out[p.id] = ACH.filter(a => { try { return !!a[4](st[p.id]); } catch { return false; } }).map(a => a[0]); out._st = st; return out; }
const achDesc = (a, s) => a[0] === 'a19' ? `你跟 ${s && s.pairWho ? nameOf(s.pairWho) : '某個人'} 一起分了 ${s ? s.pairN : 5} 筆帳。\n回台灣後建議分開幾天，冷靜一下。` : a[3];
// 大放送：每天可以免費抽幾張
const FREE = 5, SLOT = 6 * 3600e3, slotNo = () => Math.floor((Date.now() + 9 * 3600e3) / SLOT), drawKey = () => 'hym:draw:' + slotNo(), nextSlot = () => { const d = new Date((slotNo() + 1) * SLOT - 9 * 3600e3); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const KIMG = { owe: ['look', 'smirk', 'mask', 'meh'], lend: ['coin', 'gold', 'cool'], repay: ['cheer', 'jump', 'party', 'beer'], treat: ['heart', 'bigheart', 'king'], fund: ['piggy', 'chest', 'mega'], personal: ['shop', 'boba', 'globe', 'gold'], draft: ['read', 'detective', 'sleep'], tax: ['wallet', 'detective'], del: ['hide', 'shrug'], ack: ['yay', 'clap', 'book'], dispute: ['shock', 'omg', 'fire'], ok: ['yay', 'plant', 'idea', 'haha'] };
let lastSay = '';
function sayFor(t, me) {
  if (/複製|下載|失敗|不能|不支援|存不下|上傳|讀不到/.test(t.text || '')) return '';
  let pool = (SAY[t.k] || SAY.ok).slice();
  if (t.food && (t.k === 'owe' || t.k === 'lend' || t.k === 'ok')) pool = pool.concat(SAY.food);
  if (me === 'p12') pool = pool.map(x => (x.includes('跟季妏一樣') ? '季妏，這次不會又一年了吧？' : x)); // 本人看到的版本
  if (SAY_ME[me] && Math.random() < 0.22) pool = SAY_ME[me].slice();
  pool = pool.filter(x => x !== lastSay); lastSay = pool[Math.floor(Math.random() * pool.length)] || ''; return lastSay;
}
// 抽卡：每次完成動作，有機會掉一張還沒拿過的劇情卡
function drawStory(k, have, me) { const own = STORY.find(x => x[4] === me && x[0].startsWith('pc') && !have[x[0]]); if (own) return own; if (Math.random() < 0.3) { const pp = STORY.filter(x => x[1] === 'ppl' && !have[x[0]]); if (pp.length) return pp[Math.floor(Math.random() * pp.length)]; }
  if (Math.random() > 0.6) return null; let pool = STORY.filter(x => x[1] === k && !have[x[0]]); if (!pool.length && Math.random() < 0.35) pool = STORY.filter(x => !have[x[0]]); return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null; }
function ColSheet({ ctx, focus, tab0, onClose }) {
  const { me, all } = ctx, cards = buildCards(), logs = Object.values(ctx.store.logs || {});
  const mine = useMemo(() => cardsOf(me, all, logs), [all, ctx.store.logs]);
  const [open, setOpen] = useState(focus || ''), [tab, setTab] = useState(tab0 || 'story'), [ao, setAo] = useState(''), [left, setLeft] = useState(() => Math.max(0, FREE - (Number(lsGet(drawKey(), '0')) || 0)));
  const ach = useMemo(() => achAll(all, logs), [all, ctx.store.logs]), myAch = ach[me] || [], aSel = ACH.find(a => a[0] === ao);
  const freeDraw = () => { if (left <= 0) return; const pool = STORY.filter(x => !mine[x[0]]), lp = Object.values(cards).filter(c => (!c.who || c.who === me) && !mine[c.id]);
    const pick = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null, lpick = !pick && lp.length ? lp[Math.floor(Math.random() * lp.length)] : null;
    if (!pick && !lpick) { ctx.toast('全部都被你抽完了，犀牛沒東西可以給了', STK.shock, '', ''); return; }
    lsSet(drawKey(), String(FREE - left + 1)); setLeft(left - 1); buzz(18); const cid = 'col-' + me, now = Date.now(), id = pick ? pick[0] : lpick.id, ex = all.find(e => e.id === cid);
    ctx.store.write(ex ? { [`entries/${cid}/got/${id}`]: now } : { ['entries/' + cid]: { id: cid, type: 'col', owner: me, by: me, at: now, got: { [id]: now } } });
    if (pick) { setTab(pick[1] === 'ppl' ? 'ppl' : 'story'); setOpen(pick[0]); } else { setTab('line'); ctx.toast(`抽到台詞卡：「${lpick.t}」`, STK.yay, '', ''); } };
  const lineIds = Object.values(cards).filter(c => !c.who || c.who === me), total = STORY.length + lineIds.length;
  const got = STORY.filter(x => mine[x[0]]).length + lineIds.filter(c => mine[c.id]).length;
  const rank = useMemo(() => P.map(p => { const c = cardsOf(p.id, all, logs); return [p.id, Object.keys(c).filter(id => cards[id] || STORY.some(x => x[0] === id)).length, STORY.filter(x => c[x[0]]).length]; }).filter(x => x[1] > 0).sort((a, b) => b[2] - a[2] || b[1] - a[1]), [all, ctx.store.logs]);
  const st = STORY.find(x => x[0] === open);
  return html`<${Sheet} title="犀牛圖鑑" onClose=${onClose} full>
    <div class="card colhead"><img src=${STK.rich} alt="" /><div class="grow"><div class="sm ink2">我收集到</div><div class="num sbig">${got}<span class="xs ink2">　/ ${total} 張</span></div>
      <div class="bar"><i style=${`width:${Math.round(got / total * 100)}%`}></i></div><div class="xs ink2" style="margin-top:6px">劇情＋人物卡 ${STORY.filter(x => mine[x[0]]).length} / ${STORY.length}　·　台詞卡 ${lineIds.filter(c => mine[c.id]).length} / ${lineIds.length}</div></div></div>
    <button class="btn gacha" disabled=${left <= 0} onClick=${freeDraw}>${left > 0 ? `🎁 大放送・免費抽一張（還有 ${left} 次，每 6 小時補滿）` : `抽完了！${nextSlot()} 補滿 ${FREE} 次，再來`}</button>
    <div class="note" style="margin-top:12px">每次記帳、還錢、看過新帳…犀牛都會說一句話，那就是一張<b>台詞卡</b>。運氣好會多掉一張<b>劇情卡</b>，可以讀到背後的故事。之前記過的帳也都算進來了。</div>
    <div class="seg" style="margin-top:14px">${[['story', '劇情'], ['ppl', '人物'], ['line', '台詞'], ['ach', '成就'], ['rank', '排行']].map(([k, n]) => html`<button type="button" key=${k} class=${tab === k ? 'on' : ''} onClick=${() => setTab(k)}>${n}</button>`)}</div>
    ${(tab === 'story' || tab === 'ppl') && html`<div class="cgrid">${STORY.filter(x => (x[1] === 'ppl') === (tab === 'ppl')).map(([id, k, name, , who]) => html`<button key=${id} class=${'ccard' + (mine[id] ? ' got' : '')} onClick=${() => mine[id] && setOpen(id)} aria-label=${mine[id] ? name : '還沒抽到'}>
      ${who && !STORY.find(x => x[0] === id)[5] ? html`<span class="cav"><${Av} id=${who} size=${64} /></span>` : html`<img src=${STK[STORY.find(x => x[0] === id)[5] || KLBL[k][1]]} alt="" />`}<b>${mine[id] ? name : who ? nameOf(who) : '？？？'}</b><span>${mine[id] ? '★★★ 點開看劇情' : who ? '記帳、還錢時隨機掉落' : `${KLBL[k][0]}時有機會掉落`}</span></button>`)}
      ${tab === 'ppl' && !STORY.some(x => x[1] === 'ppl') && html`<div class="card sm ink2" style="grid-column:1/-1">人物卡要連上雲端帳本才會出現。</div>`}</div>`}
    ${tab === 'line' && Object.keys(KLBL).map(k => { const list = lineIds.filter(c => c.k === k); if (!list.length) return null; const n = list.filter(c => mine[c.id]).length;
      return html`<div class="sec" key=${k}><div class="sec-h"><h2>${KLBL[k][0]}</h2><span class="xs ink2">${n} / ${list.length}</span></div><div class="card lines">${list.map(c => html`<div key=${c.id} class=${'lrow' + (mine[c.id] ? ' got' : '')}><i>${mine[c.id] ? '★' : '·'}</i><span>${mine[c.id] ? `「${c.t}」` : '？？？？？？'}</span></div>`)}</div></div>`; })}
    ${tab === 'ach' && html`<div class="sec"><div class="sec-h"><h2>我的成就</h2><span class="xs ink2">${myAch.length} / ${ACH.length}</span></div>
      <div class="cgrid">${ACH.map(a => { const on = myAch.includes(a[0]), who = P.filter(p => ach[p.id].includes(a[0])); return html`<button key=${a[0]} class=${'ccard ach' + (on ? ' got' : '')} onClick=${() => setAo(a[0])}><img src=${STK[a[1]] || STK.yay} alt="" /><b>${a[2]}</b><span>${on ? '✓ 已解鎖' : who.length ? `${who.length} 人拿到了` : '還沒有人拿到'}</span></button>`; })}</div>
      <p class="xs ink2" style="margin-top:10px">成就是從帳本直接算出來的，就算沒開過 App 的人也有份。點開可以看誰拿到了。</p></div>`}
    ${aSel && html`<div class="veil" style="z-index:70" onClick=${e => e.target === e.currentTarget && setAo('')}><div class="dialog story" role="dialog" aria-label=${aSel[2]}><img src=${STK[aSel[1]] || STK.yay} alt="" /><div class="xs" style="color:#B4740A;font-weight:700;letter-spacing:.1em">${myAch.includes(aSel[0]) ? '✓ 成就已解鎖' : '成就・還沒解鎖'}</div><h3>${aSel[2]}</h3>
      ${achDesc(aSel, ach._st[me]).split('\n').map((p, i) => html`<p key=${i}>${p}</p>`)}
      ${(() => { const who = P.filter(p => ach[p.id].includes(aSel[0])); return html`<div class="achwho"><div class="xs ink2">${who.length ? `拿到的人（${who.length}）` : '目前還沒有人拿到，搶頭香'}</div><div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px;justify-content:center">${who.map(p => html`<span class="chip" key=${p.id}>${p.name}</span>`)}</div></div>`; })()}
      <button class="btn" style="margin-top:14px" onClick=${() => setAo('')}>收起來</button></div></div>`}
    ${tab === 'rank' && html`<div class="sec">${rank.length ? html`<div class="list">${rank.map(([id, n, sn], i) => html`<div class="item" key=${id}><span class="rk">${i + 1}</span><${Av} id=${id} size=${40} /><div class="grow"><div class="t">${nameOf(id)}${id === me ? '（我）' : ''}</div><div class="s">劇情卡 ${sn} 張　·　成就 ${(ach[id] || []).length} 個</div></div><div class="amt"><b>${n}</b><span>張</span></div></div>`)}</div>` : html`<div class="card sm ink2">還沒有人抽到卡。記一筆帳試試。</div>`}
      <p class="xs ink2" style="margin-top:10px">先比劇情卡，再比總張數。只看得到張數，看不到別人抽到哪幾張。</p></div>`}
    ${st && html`<div class="veil" style="z-index:70" onClick=${e => e.target === e.currentTarget && setOpen('')}><div class="dialog story" role="dialog" aria-label=${st[2]}>${st[4] && !st[5] ? html`<div style="text-align:center;margin-bottom:6px"><${Av} id=${st[4]} size=${84} /></div>` : html`<img src=${STK[st[5] || KLBL[st[1]][1]]} alt="" />`}<div class="xs" style="color:#B4740A;font-weight:700;letter-spacing:.1em">★★★ ${st[4] ? `人物卡・${nameOf(st[4])}` : '劇情卡'}</div><h3>${st[2]}</h3>
      ${st[3].split('\n').map((p, i) => html`<p key=${i}>${p}</p>`)}<button class="btn" style="margin-top:14px" onClick=${() => setOpen('')}>收起來</button></div></div>`}
  <//>`;
}
let CONFIRM = () => {}; // 由 App 接上確認視窗
let BACK = null; // 記一筆填到一半時，返回鍵先問要不要放棄
let CUR = 'JPY'; // 目前畫面顯示的幣別（右上角切換）
const disp = (amt, from) => money(toCents(amt, from, RATE), CUR);
const dispAlt = (amt, from) => money(toCents(amt, from, RATE), other(CUR));
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const dayLabel = iso => { const [y, m, d] = (iso || today()).split('-').map(Number); return { md: `${m}/${d}`, w: '週' + '日一二三四五六'[new Date(y, m - 1, d).getDay()] }; };
const clock = ts => { const d = new Date(ts); return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const num = v => Number(String(v == null ? '' : v).replace(/[^\d]/g, '')) || 0;
// 金額輸入：全形轉半形、小數點以下捨去、最多 9 位
const digits = v => String(v).replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/[.．。].*$/, '').replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '').slice(0, 9);
const ordered = (ids, first) => { const s = new Set(ids); const out = IDS.filter(id => s.has(id)); return first && s.has(first) ? [first, ...out.filter(x => x !== first)] : out; };
const sumv = o => Object.values(o || {}).reduce((a, b) => a + (Number(b) || 0), 0);
const lsGet = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };
const entryAmount = e => (e.type === 'fundIn' ? sumv(e.shares) : e.amount);
const METHOD = { cash: '現金', card: '刷卡', epay: '電子支付' };
// 需要「我」按確認的人：有份的、掏錢的、經手的、收款的（記錄人自己不用）
const involved = e => new Set([...payersOf(e), e.handler, e.collector, e.from, e.to, ...Object.keys(e.shares || {}), ...(e.people || [])].filter(Boolean));
const openDisputes = e => Object.values(e.disputes || {}).filter(d => d.status === 'open');
// 確認是綁在「這一版」上的：帳被修改（upd 變了）之後，舊的確認自動失效
const acked = (e, id) => !!e.acks[id] && e.acks[id] === e.upd;
const isGroup = e => e.type === 'expense' || e.type === 'fundIn' || e.type === 'transfer';
const needAck = (e, me) => !e.deleted && isGroup(e) && e.by !== me && involved(e).has(me) && !acked(e, me) && !Object.values(e.disputes).some(d => d.by === me && d.status === 'open');

function meta(e) {
  const n = (e.people && e.people.length) || Object.keys(e.shares || {}).length;
  const cat = CAT[e.cat] ? e.cat : 'other';
  if (e.type === 'fundIn') { const k = Object.keys(e.shares).length, x = e.expect.length || k; return { ic: 'fund', cls: 'c-fund', title: e.title || '收公費', sub: `${nameOf(e.collector)} 保管 · 已繳 ${k}/${x} 人` }; }
  if (e.type === 'transfer') return { ic: 'tr', cls: 'c-tr', title: e.title || '轉帳', sub: `${nameOf(e.from)} 給 ${nameOf(e.to)}` };
  if (e.type === 'personal') return { ic: cat, cls: 'c-' + cat, title: e.title, sub: CAT[cat].name };
  const how = METHOD[e.method] || '';
  if (e.treat) return { ic: 'treat', cls: 'c-treat', title: e.title, sub: `${nameOf(e.payer)} 請客 · ${n} 人` };
  if (e.fund) { const cl = Object.keys(claimsOf(e)), due = cl.filter(id => !e.reimb[id]); return { ic: cat, cls: 'c-fund', fund: true, title: e.title, sub: `公費 · ${cl.length <= 2 ? cl.map(nameOf).join('、') : cl.length + ' 人'} 先墊 · ${due.length ? '待發款' : '已發款'}` }; }
  const pm = payMap(e), ps = payersOf(e);
  if (ps.length > 1) {
    const cnt = {}; for (const id in pm) if (pm[id] !== id) cnt[pm[id]] = (cnt[pm[id]] || 0) + 1;
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    return { ic: cat, cls: 'c-' + cat, title: e.title, sub: top ? `${nameOf(top[0])} 幫 ${top[1]} 人先出 · 共 ${n} 人` : `各付各的 · ${n} 人` };
  }
  return { ic: cat, cls: 'c-' + cat, title: e.title, sub: `${nameOf(ps[0] || e.payer)} ${how}先付 · ${n} 人分` };
}
// 這筆帳「誰要給誰」，依收款人分組：[[收款人, [[付款人, 金額(原幣)]...]]]
function owesOf(e) {
  const pm = payMap(e); if (!pm || e.treat) return [];
  const g = {};
  for (const id of ordered(Object.keys(pm))) if (pm[id] !== id) (g[pm[id]] = g[pm[id]] || []).push([id, e.shares[id]]);
  return ordered(Object.keys(g)).map(k => [k, g[k]]);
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

const Ico = ({ n }) => html`<span class="ic" dangerouslySetInnerHTML=${{ __html: iconSVG(n) }}></span>`;
const Av = ({ id, size }) => html`<span class="av" style=${size ? `width:${size}px;height:${size}px` : ''} dangerouslySetInnerHTML=${{ __html: avatarSVG(id) }}></span>`;
const Who = ({ id }) => html`<span class="who"><${Av} id=${id} /><span>${nameOf(id)}</span></span>`;
const Avs = ({ ids, max = 6 }) => html`<span class="avs">${ids.slice(0, max).map(id => html`<${Av} id=${id} size=${24} key=${id} />`)}${ids.length > max && html`<span class="more">+${ids.length - max}</span>`}</span>`;

function Sheet({ title, onClose, children, footer, full, left = '關閉', right, modal, guard }) {
  useEffect(() => { const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = o; }; }, []);
  const close = guard ? () => CONFIRM({ text: '放棄剛剛填的內容嗎？\n還沒存的不會留下來。', ok: '放棄', img: STK.gasp, onOk: onClose }) : onClose;
  if (guard !== undefined) BACK = guard ? () => { close(); return true; } : null;
  useEffect(() => () => { if (guard !== undefined) BACK = null; }, []);
  return html`<div class="veil" onClick=${e => !modal && e.target === e.currentTarget && close()}>
    <div class=${'sheet' + (full ? ' full' : '')} role="dialog" aria-label=${title}>
      <div class="sheet-h"><button onClick=${close}>${left}</button><h2>${title}</h2>${right || html`<button aria-hidden="true"></button>`}</div>
      <div class="sheet-b">${children}</div>
      ${footer && html`<div class="sheet-f">${footer}</div>`}
    </div></div>`;
}

function PeoplePicker({ sel, onToggle, amounts, first, hide }) {
  const s = new Set(sel), f = new Set(first || []);
  const list = (first ? [...P.filter(p => f.has(p.id)), ...P.filter(p => !f.has(p.id))] : P).filter(p => !(hide || []).includes(p.id));
  return html`<div class="pgrid">${list.map(p => html`<button type="button" key=${p.id} class=${'pp' + (s.has(p.id) ? ' on' : '')} onClick=${() => onToggle(p.id)} aria-pressed=${s.has(p.id)}>
    <${Av} id=${p.id} />${s.has(p.id) && html`<i class="ck">✓</i>`}<span class="ell">${p.name}</span>${amounts && s.has(p.id) && amounts[p.id] != null && html`<em>${amounts[p.id]}</em>`}</button>`)}</div>`;
}
function PersonRow({ value, onPick, withFund, first }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.scrollLeft = 0; }, [value]); // 選到的人會排到最前面，捲回開頭才看得到
  return html`<div class="hscroll" ref=${ref}>
  ${withFund && html`<button type="button" class=${'prow' + (value === 'fund' ? ' on' : '')} onClick=${() => onPick('fund')}><${Av} id="fund" /><span>公費</span></button>`}
  ${[...P.filter(p => p.id === value), ...P.filter(p => p.id !== value && (first || []).includes(p.id)), ...P.filter(p => p.id !== value && !(first || []).includes(p.id))].map(p => html`<button type="button" key=${p.id} class=${'prow' + (value === p.id ? ' on' : '')} onClick=${() => onPick(p.id)}><${Av} id=${p.id} /><span>${p.name}</span></button>`)}</div>`;
}
const CurSeg = ({ value, onChange }) => html`<button type="button" class="curbtn" onClick=${() => onChange(other(value))} aria-label="切換輸入幣別">${value === 'JPY' ? '改用台幣輸入' : '改回日幣輸入'}</button>`;
const AmountBox = ({ cur, setCur, value, onInput, readOnly, noSwitch }) => html`<div>
  <div class=${'amtbox' + (cur === 'TWD' ? ' twd' : '')}><span class="cursym">${cur === 'JPY' ? '¥' : 'NT$'}</span>
    ${readOnly ? html`<div class="ro">${fmt(num(value))}</div>` : html`<input inputmode="numeric" pattern="[0-9]*" maxlength="9" placeholder="0" value=${value} onInput=${e => onInput(digits(e.target.value))} />`}</div>
  <div class="conv"><span>${cur === 'JPY' ? (num(value) ? `≈ ${money(toCents(num(value), cur, RATE), 'TWD')}` : `日幣　¥100 ≈ NT$${(RATE * 100).toFixed(2)}`) : `台幣輸入，會換成 ${money(toCents(num(value), cur, RATE), 'JPY')} 記帳`}</span>${!noSwitch && html`<${CurSeg} value=${cur} onChange=${setCur} />`}</div></div>`;
const CatCards = ({ value, onPick }) => html`<div class="catcards">${CATS.map(c => html`<button type="button" key=${c.id} class=${'catc c-' + c.id + (value === c.id ? ' on' : '')} onClick=${() => onPick(c.id)}><i><${Ico} n=${c.id} /></i>${c.name}</button>`)}</div>`;

// ───────── 記一筆（三步驟：買了什麼 → 誰有份 → 誰付錢）─────────
function AddSheet({ ctx, edit, preset, onClose }) {
  const { me, all } = ctx;
  const last = useMemo(() => all.filter(e => e.type === 'expense' && !e.deleted && e.by === me && !e.fund).sort((a, b) => b.at - a.at)[0], []);
  const groups = useMemo(() => { const m = {}; all.filter(e => e.type === 'expense' && !e.deleted && !e.fund && e.people.length > 1 && (e.by === me || e.people.includes(me))).sort((a, b) => b.at - a.at).slice(0, 40).forEach((e, i) => { const k = e.people.slice().sort().join(','); m[k] = m[k] || { k, ids: e.people.slice().sort(), n: 0, first: i }; m[k].n++; });
    return Object.values(m).sort((a, b) => (a.first === 0 ? -1 : b.first === 0 ? 1 : b.n - a.n || a.first - b.first)).slice(0, 4); }, []);
  const [step, setStep] = useState(0);
  const keeper = (() => { const k = Object.entries(ctx.S.fundHeld).sort((a, b) => b[1] - a[1])[0]; return k && k[1] > 0 ? k[0] : me; })();
  const [d, setD] = useState(() => edit ? {
    title: edit.title || '', cat: edit.cat || 'food', icon: edit.icon || '', currency: edit.currency, amount: String(edit.amount || ''), img: edit.img || '',
    payMode: edit.fund ? 'fund' : Object.keys(edit.paidFor).length ? 'multi' : 'one', payer: edit.payer || me, handler: edit.handler || me,
    payers: Object.keys(edit.paidFor).length ? ordered(Object.values(edit.paidFor)) : [], paidFor: { ...edit.paidFor }, method: edit.method || '',
    people: edit.people.length ? edit.people : Object.keys(edit.shares),
    mode: edit.mode || 'equal', items: edit.items.length ? edit.items.map(it => ({ ...it, price: String(it.price) })) : [{ name: '', price: '', who: [] }],
    tax: edit.tax || 0, custom: edit.mode === 'custom' ? Object.fromEntries(Object.entries(edit.treat && edit.split ? edit.split : edit.treat ? {} : edit.shares).map(([k, v]) => [k, String(v)])) : {},
    treat: !!edit.treat, date: edit.date || today(), note: edit.note || '', catTouched: true, amtTouched: true,
  } : {
    title: (preset && preset.title) || '', cat: 'food', icon: '', currency: 'JPY', amount: preset && preset.amount ? String(preset.amount) : '', img: (preset && preset.img) || '', payMode: 'one', payer: (preset && preset.payer) || me, handler: keeper,
    payers: [], paidFor: {}, method: '', people: [], mode: 'equal', items: [{ name: '', price: '', who: [] }], tax: 0, custom: {}, treat: false,
    date: (preset && preset.date) || today(), note: '', catTouched: false, amtTouched: !!(preset && preset.amount),
  });
  const set = patch => setD(o => ({ ...o, ...(typeof patch === 'function' ? patch(o) : patch) }));
  const [openItem, setOpenItem] = useState(-1);
  useEffect(() => { if (edit || (preset && preset.title)) return; const t = setTimeout(() => { const el = document.querySelector('.sheet input.fld'); if (el) try { el.focus({ preventScroll: true }); } catch { /* ignore */ } }, 80); return () => clearTimeout(t); }, []);
  const isFund = d.payMode === 'fund', isMulti = d.payMode === 'multi', treat = d.treat && d.payMode === 'one';
  const firstId = isFund ? d.handler : isMulti ? d.payers[0] : d.payer;

  // 智慧輸入：「一蘭拉麵 4980 @陳昱」→ 品名、金額、有份的人
  const atQ = (d.title.match(/[@＠]([^\s@＠]*)$/) || [])[1];
  const sgst = atQ != null ? P.filter(p => p.name.includes(atQ) && !d.people.includes(p.id)).slice(0, 8) : [];
  const barNum = t => (t.replace(/[@＠][^\s@＠]*/g, ' ').match(/\s(\d{3,9})\s*$/) || [])[1];
  const cleanTitle = t => { let x = t.replace(/[@＠][^\s@＠]*/g, ' '); if (d.barAmt && barNum(x) === d.barAmt) x = x.replace(/\s\d{3,9}\s*$/, ''); return x.replace(/\s+/g, ' ').trim(); };
  const onTitle = v => set(o => {
    const patch = { title: v }, m = barNum(v);
    if (o.mode !== 'items' && !o.amtTouched) { if (m) { patch.amount = digits(m); patch.barAmt = m; } else if (o.barAmt) { patch.amount = ''; patch.barAmt = ''; } }
    if (!o.catTouched) for (const c of CATS) { const hit = c.presets.find(([, n]) => v.includes(n)); if (hit) { patch.cat = c.id; patch.icon = hit[0]; break; } }
    return patch;
  });
  const pickAt = id => set(o => ({ title: o.title.replace(/\s*[@＠][^\s@＠]*$/, ''), people: [...new Set([...o.people, id])] }));
  const toggle = id => set(o => ({ people: o.people.includes(id) ? o.people.filter(x => x !== id) : [...o.people, id] }));
  const setItem = (i, patch) => set(o => ({ items: o.items.map((it, k) => (k === i ? { ...it, ...patch } : it)) }));

  const r = useMemo(() => {
    let amount = 0, shares = {}, people = [], e1 = '', e2 = '', e3 = '', pm = null;
    if (d.mode === 'items') {
      const its = d.items.filter(it => num(it.price) > 0).map(it => ({ ...it, price: num(it.price) }));
      const s = splitItems(its, d.tax, ordered(IDS, firstId));
      amount = s.total; shares = s.shares; people = ordered(Object.keys(shares), firstId);
      if (!its.length) e2 = '先加一項，填上價錢'; else if (s.unassigned) e2 = '還有品項沒選「這是誰的」';
    } else {
      amount = num(d.amount); people = ordered(d.people, firstId);
      if (!amount) e1 = '先輸入總共多少錢';
      if (!people.length) e2 = '點一下誰有份';
      else if (d.mode !== 'custom' && amount < people.length) e2 = '金額比人數還少，沒辦法均分';
      else if (d.mode === 'custom') {
        people.forEach(id => { if (num(d.custom[id]) > 0) shares[id] = num(d.custom[id]); });
        const diff = amount - sumv(shares);
        if (diff) e2 = diff > 0 ? `還有 ${orig(diff, d.currency)} 沒分完` : `分超過了 ${orig(-diff, d.currency)}`;
        else people = people.filter(id => shares[id] > 0);
      } else shares = splitEqual(amount, people);
    }
    const ids = Object.keys(shares);
    if (isFund) { if (!d.handler) e3 = '選一下誰經手'; }
    else if (isMulti) {
      if (!d.payers.length) e3 = '點一下有誰掏錢';
      else pm = Object.fromEntries(ids.map(id => [id, d.payers.includes(id) ? id : d.payers.includes(d.paidFor[id]) ? d.paidFor[id] : d.payers[0]]));
    } else { if (!d.payer) e3 = '選一下誰先付'; else pm = Object.fromEntries(ids.map(id => [id, d.payer])); }
    return { amount, shares, people, pm, errs: [e1, e1 || e2, e1 || e2 || e3] };
  }, [d]);
  const err = r.errs[step];
  const pv = (() => { if (r.errs[2] || isFund || isMulti || d.treat) return ''; const ids = Object.keys(r.shares), p = d.payer, pn = p === me ? '你' : nameOf(p), oth = ids.filter(i => i !== p);
    if (!oth.length) return `只有${pn}自己有份，沒有人要給錢`;
    const same = oth.every(i => r.shares[i] === r.shares[oth[0]]), who = oth.length === 1 ? (oth[0] === me ? '你' : nameOf(oth[0])) : `${oth.length} 人${same ? '各' : '共'}`;
    return `${who}要給${pn} ${orig(same ? r.shares[oth[0]] : oth.reduce((a, i) => a + r.shares[i], 0), d.currency)}` + (ids.includes(p) ? `　·　${pn}自己也算一份 ${orig(r.shares[p], d.currency)}` : `　·　${pn}沒有算在內`); })();
  const dup = !edit && r.amount > 0 && all.find(e => e.type === 'expense' && !e.deleted && e.date === d.date && Math.abs(toCents(e.amount, e.currency, RATE) - toCents(r.amount, d.currency, RATE)) < 100);

  const save = () => {
    if (r.errs[2]) return;
    const cat = CAT[d.cat] || CAT.other;
    const e = {
      id: edit ? edit.id : newId(), type: 'expense', at: edit ? edit.at : Date.now(), by: edit ? edit.by : me, upd: Date.now(),
      title: cleanTitle(d.title) || cat.name, cat: d.cat, icon: d.icon || cat.icon, currency: d.currency, amount: r.amount, date: d.date || today(), note: d.note.trim(),
      mode: d.mode, people: r.people, shares: treat ? { [d.payer]: r.amount } : r.shares,
    };
    if (d.method && !isFund) e.method = d.method;
    if (d.img) e.img = d.img;
    if (isFund) { e.fund = true; e.handler = d.handler; }
    else if (isMulti) { const ps = [...new Set(Object.values(r.pm))]; if (ps.length === 1) e.payer = ps[0]; else e.paidFor = r.pm; }
    else { e.payer = d.payer; if (treat) { e.treat = true; e.split = r.shares; } }
    if (d.mode === 'items') { e.items = d.items.filter(it => num(it.price) > 0).map(it => ({ name: it.name.trim() || '品項', price: num(it.price), who: ordered(it.who) })); e.tax = d.tax; }
    ctx.act.saveEntry(e, edit);
    if (preset && preset.draftId) ctx.act.doneDraft(preset.draftId);
    onClose();
  };
  const dirty = !edit && (d.title.trim() || num(d.amount) || d.items.some(it => it.name || it.price) || (d.people.length && !(preset && preset.fund)));
  const quit = () => (dirty ? ctx.confirm({ text: '放棄這一筆嗎？\n剛剛填的內容不會留下來。', ok: '放棄', img: STK.gasp, onOk: onClose }) : onClose());
  BACK = dirty ? () => { quit(); return true; } : null;
  useEffect(() => () => { BACK = null; }, []);
  const food = d.cat === 'food';
  const cat = CAT[d.cat] || CAT.other;
  const shareLbl = Object.fromEntries(Object.entries(r.shares).map(([k, v]) => [k, fmt(v)]));
  const nonPayers = isMulti ? r.people.filter(id => !d.payers.includes(id)) : [];
  // 預覽：記下來之後誰要給誰
  const owes = (() => { if (!r.pm || treat || r.errs[2]) return []; const g = {}; for (const id of r.people) if (r.pm[id] !== id) (g[r.pm[id]] = g[r.pm[id]] || []).push(id); return ordered(Object.keys(g)).map(k => [k, g[k]]); })();
  const selfPaid = r.pm && !treat ? r.people.filter(id => r.pm[id] === id && !owes.some(o => o[0] === id)) : [];
  const STEPS = ['買了什麼', '誰有份', '誰付錢'];
  const hints = [`${cleanTitle(d.title) || cat.name}　${d.mode === 'items' ? '金額下一步逐項加總' : orig(r.amount, d.currency)}`,
    d.mode === 'equal' && r.people.length ? `${r.people.length} 人均分，每人約 ${orig(r.shares[r.people[r.people.length - 1]] || 0, d.currency)}` : `共 ${orig(r.amount, d.currency)}，${r.people.length} 人有份`,
    treat ? `${nameOf(d.payer)} 請 ${r.people.length} 人` : isFund ? `從公費扣 ${orig(r.amount, d.currency)}` : owes.length ? `${owes.reduce((a, o) => a + o[1].length, 0)} 人要還錢給付款人${selfPaid.length ? `，${selfPaid.length} 人自己付` : ''}` : '各付各的，沒有人欠錢'];

  return html`<${Sheet} title=${edit ? '修改這一筆' : isFund ? '公費支出' : '記一筆分帳'} modal onClose=${step > 0 ? () => setStep(step - 1) : quit} full left=${step > 0 ? '‹ 上一步' : '取消'}
    right=${step > 0 && html`<button onClick=${quit}>取消</button>`}
    footer=${html`${dup && step > 0 && html`<div class="hint">同一天已有同金額的「${dup.title}」（${nameOf(dup.by)} 記的），確定不是同一筆？</div>`}<div class=${'hint' + (err ? '' : pv ? ' ok pv' : ' ok')}>${err || pv || hints[step]}</div>
      ${step === 0 && !edit && !r.errs[2] && d.payMode === 'one' && !d.treat ? html`<div class="row" style="gap:8px"><button class="btn ghost" style="flex:1" onClick=${() => setStep(1)}>細調</button><button class="btn" style="flex:2.4" onClick=${save}>直接記下 · ${r.people.length} 人均分、${d.payer === me ? '我' : nameOf(d.payer)}先付</button></div>`
        : html`<button class="btn" disabled=${!!err} onClick=${() => (step < 2 ? setStep(step + 1) : save())}>${step < 2 ? `下一步：${STEPS[step + 1]}` : edit ? '儲存修改' : '記下來'}</button>`}`}>
    <div class="steps">${STEPS.map((s, i) => html`<button type="button" key=${s} class=${i === step ? 'on' : i < step ? 'done' : ''} disabled=${i > step && !!r.errs[i - 1]} onClick=${() => setStep(i)}><i>${i < step ? '✓' : i + 1}</i>${s}</button>`)}</div>

    ${step === 0 && html`
      <${CatCards} value=${d.cat} onPick=${id => set({ cat: id, catTouched: true, icon: '' })} />
      <div class="hscroll" style="margin-top:10px">${cat.presets.map(([ic, n]) => html`<button type="button" key=${n} class=${'pre' + (cleanTitle(d.title) === n ? ' on' : '')} onClick=${() => set(o => ({ title: n + (o.barAmt ? ' ' + o.barAmt : ''), catTouched: true }))}>${n}</button>`)}</div>
      <div class="lbl">在哪裡、買了什麼<small>可直接打「一蘭拉麵 4980 @名字」</small></div>
      <input class="fld" placeholder=${`例如：一蘭拉麵、${cat.presets[0][1]}`} value=${d.title} onInput=${e => onTitle(e.target.value)} enterkeyhint="done" />
      ${sgst.length > 0 && html`<div class="sgst">${sgst.map(p => html`<button type="button" key=${p.id} onClick=${() => pickAt(p.id)}><${Av} id=${p.id} />${p.name}</button>`)}</div>`}
      <div class="lbl">總共多少錢</div>
      <div class="seg" style="margin-bottom:10px">${[['total', '直接輸入總額'], ['items', '逐項輸入（各算各的）']].map(([k, n]) => html`<button type="button" class=${(d.mode === 'items') === (k === 'items') ? 'on' : ''} onClick=${() => set(o => ({ mode: k === 'items' ? 'items' : o.mode === 'items' ? 'equal' : o.mode }))}>${n}</button>`)}</div>
      ${d.mode === 'items' ? html`<div class="note">下一步逐項輸入「誰的、什麼東西、多少錢」，總額會自動加總。</div>`
        : html`<${AmountBox} cur=${d.currency} setCur=${c => set({ currency: c })} value=${d.amount} onInput=${v => set({ amount: v, amtTouched: true, barAmt: '' })} />`}
      ${d.mode === 'items' && html`<div class="row" style="margin-top:10px"><span class="sm ink2 grow">幣別</span><${CurSeg} value=${d.currency} onChange=${c => set({ currency: c })} /></div>`}
      ${!edit && d.mode !== 'items' && html`<div class="lbl">誰有份<small>${d.people.length ? `已選 ${d.people.length} 人` : '點頭像勾選'}</small><span class="r"><button type="button" class="mini" onClick=${() => set({ people: IDS.slice() })}>全員</button>
          ${groups[0] && groups[0].first === 0 && html`<button type="button" class="mini" onClick=${() => set({ people: groups[0].ids.slice() })}>同上一筆</button>`}${d.people.length > 0 && html`<button type="button" class="mini" onClick=${() => set({ people: [] })}>清空</button>`}</span></div>
        <div class="box"><${PeoplePicker} sel=${d.people} onToggle=${toggle} amounts=${d.mode === 'equal' && !r.errs[1] ? shareLbl : null} /></div>`}
      ${dup && html`<div class="note warn">同一天已經有一筆同金額的帳：「${dup.title}」${orig(dup.amount, dup.currency)}（${nameOf(dup.by)} 記的）。如果是同一筆就不用再記，按取消即可。</div>`}
      <div class="two" style="margin-top:4px"><div><div class="lbl">日期</div><input class="fld" type="date" value=${d.date} onInput=${e => set({ date: e.target.value })} /></div>
        <div><div class="lbl">備註</div><input class="fld" placeholder="可不填" value=${d.note} onInput=${e => set({ note: e.target.value })} /></div></div>
      <div class="lbl">收據照片<small>可不加</small></div><${PhotoField} ctx=${ctx} value=${d.img} onChange=${v => set({ img: v })} label="附上收據或發票" />`}

    ${step === 1 && d.mode !== 'items' && html`
      <div class="lbl">這筆誰有份<span class="r"><button type="button" class="mini" onClick=${() => set({ people: IDS.slice() })}>全員</button>
        ${last && html`<button type="button" class="mini" onClick=${() => set({ people: last.people.slice() })}>同上一筆</button>`}<button type="button" class="mini" onClick=${() => set({ people: [] })}>清空</button></span></div>
      <div class="box"><${PeoplePicker} sel=${d.people} onToggle=${toggle} amounts=${d.mode === 'equal' && !r.errs[1] ? shareLbl : null} /></div>
      <div class="lbl">怎麼分</div>
      <div class="seg">${[['equal', '大家均分'], ['custom', '每人金額不同']].map(([k, n]) => html`<button type="button" class=${d.mode === k ? 'on' : ''} onClick=${() => set({ mode: k })}>${n}</button>`)}</div>
      ${d.mode === 'custom' && d.people.length > 0 && html`<div class="box" style="margin-top:10px">
        ${ordered(d.people, firstId).map(id => html`<div class="crow" key=${id}><${Av} id=${id} size=${32} /><span class="grow">${nameOf(id)}</span><span class="mute sm">${sym(d.currency)}</span>
          <input inputmode="numeric" placeholder="0" value=${d.custom[id] || ''} onInput=${e => set(o => ({ custom: { ...o.custom, [id]: digits(e.target.value) } }))} /></div>`)}
        <div class="sumline"><span>已分 ${orig(sumv(Object.fromEntries(d.people.map(id => [id, num(d.custom[id])]))), d.currency)} / ${orig(num(d.amount), d.currency)}</span>
          <button type="button" class="mini" onClick=${() => set(o => { const fixed = o.people.filter(id => num(o.custom[id]) > 0), rest = ordered(o.people.filter(id => !(num(o.custom[id]) > 0)), firstId);
            const left = num(o.amount) - fixed.reduce((a, id) => a + num(o.custom[id]), 0); if (left <= 0 || !rest.length) return {}; const sp = splitEqual(left, rest);
            return { custom: { ...o.custom, ...Object.fromEntries(rest.map(id => [id, String(sp[id])])) } }; })}>剩下的平分</button></div></div>`}`}

    ${step === 1 && d.mode === 'items' && html`
      <div class="lbl">${food ? '誰點了什麼' : '誰買了什麼'}<small>多人一起的會自動平分</small></div>
      <div class="box">
      ${d.items.map((it, i) => html`<div class="iitem" key=${i}>
        <div class="irow"><input placeholder=${food ? `第 ${i + 1} 道（例：豚骨拉麵）` : `第 ${i + 1} 項（例：飲料）`} value=${it.name} onInput=${e => setItem(i, { name: e.target.value })} />
          <input class="p" inputmode="numeric" placeholder="價錢" value=${it.price} onInput=${e => setItem(i, { price: digits(e.target.value) })} />
          <button type="button" class="x" aria-label="刪除品項" onClick=${() => { set(o => ({ items: o.items.length > 1 ? o.items.filter((_, k) => k !== i) : [{ name: '', price: '', who: [] }] })); setOpenItem(-1); }}>×</button></div>
        <button type="button" class=${'iwho' + (num(it.price) > 0 && !it.who.length ? ' warn' : '')} onClick=${() => setOpenItem(openItem === i ? -1 : i)}>
          ${it.who.length ? html`<${Avs} ids=${ordered(it.who)} max=${7} /><span>${it.who.length === 1 ? nameOf(it.who[0]) : `${it.who.length} 人一起分`}</span>` : html`<span>點這裡選「這是誰的」</span>`}
          <span style="margin-left:auto">${openItem === i ? '收合' : '選人'}</span></button>
        ${openItem === i && html`<div style="padding:6px 0 2px"><div class="row" style="justify-content:flex-end;margin-bottom:4px"><button type="button" class="mini" onClick=${() => setItem(i, { who: IDS.slice() })}>全員一起分</button><button type="button" class="mini" onClick=${() => setItem(i, { who: [] })}>清空</button></div>
          <${PeoplePicker} sel=${it.who} onToggle=${id => setItem(i, { who: it.who.includes(id) ? it.who.filter(x => x !== id) : [...it.who, id] })} /></div>`}
      </div>`)}
      <button type="button" class="btn ghost sm2" style="width:100%;margin-top:12px" onClick=${() => { set(o => ({ items: [...o.items, { name: '', price: '', who: [] }] })); setOpenItem(d.items.length); }}>＋ 再加一項</button>
      <div class="sumline"><span>稅金</span><div class="pill">${[[0, '已含稅'], [8, '+8%'], [10, '+10%']].map(([v, n]) => html`<button type="button" class=${d.tax === v ? 'on' : ''} onClick=${() => set({ tax: v })}>${n}</button>`)}</div></div>
      ${r.people.length > 0 && html`<div style="margin-top:10px;border-top:1px solid var(--line);padding-top:6px">${d.tax > 0 && html`<div class="sumline" style="margin:0 0 4px"><span>小計 ${orig(d.items.reduce((a, it) => a + num(it.price), 0), d.currency)}＋稅 ${d.tax}%</span><span class="num">${orig(r.amount - d.items.reduce((a, it) => a + num(it.price), 0), d.currency)}</span></div>`}<div class="sumline" style="margin:0 0 4px"><b class="serif">合計</b><b class="num">${orig(r.amount, d.currency)}</b></div>${r.people.map(id => html`<div class="srow" key=${id}><${Av} id=${id} /><span class="grow">${nameOf(id)}</span><b>${orig(r.shares[id], d.currency)}</b></div>`)}</div>`}
      </div>`}

    ${step === 2 && html`
      <div class="lbl">結帳的時候，錢是怎麼付的？</div>
      <div class="opts">${[['one', 'me', '一個人先付全部', '最常見：一個人刷卡或付現，其他人之後還他'], ['multi', 'tr', '分開付／有人幫別人出', '例：8 人吃飯，A 幫 3 個人先出，其他人各付各的'], ['fund', 'fund', '這是全員的花費，用公費', '門票、計程車、一起煮飯：改到「公費請款」，不用分帳']].filter(o => !(edit && o[0] === 'fund')).map(([k, ic, t, s]) => html`
        <button type="button" key=${k} class=${'opt' + (d.payMode === k ? ' on' : '')} onClick=${() => (k === 'fund' ? ctx.open({ k: 'fundOut', preset: { title: cleanTitle(d.title), cat: d.cat, amount: r.amount, currency: d.currency, people: r.people, date: d.date } }) : set(o => ({ payMode: k, payers: k === 'multi' && !o.payers.length ? (r.people.includes(me) ? [me] : []) : o.payers })))}><i><${Ico} n=${ic} /></i><div><b>${t}</b><span>${s}</span></div><em></em></button>`)}</div>

      ${d.payMode === 'one' && html`<div class="lbl">誰付的</div><${PersonRow} first=${[me, ...r.people]} value=${d.payer} onPick=${id => set({ payer: id })} />
        <button type="button" class=${'treat' + (d.treat ? ' on' : '')} onClick=${() => set(o => ({ treat: !o.treat }))} aria-pressed=${d.treat}>
          <img src=${STK.heart} alt="" /><div><b>${d.treat ? `${nameOf(d.payer)}：這餐我請！` : '這餐請大家'}</b><span>${d.treat ? '不會有人欠錢，會記進請客榜' : '打開後不分帳，由付款人全包'}</span></div><i class="sw"></i></button>`}

      ${isMulti && html`<div class="lbl">有誰掏錢？<small>可以選好幾個</small></div>
        <div class="box"><${PeoplePicker} first=${r.people} sel=${d.payers} onToggle=${id => set(o => ({ payers: o.payers.includes(id) ? o.payers.filter(x => x !== id) : ordered([...o.payers, id]) }))} /></div>
        ${d.payers.length > 0 && nonPayers.length > 0 && html`<div class="lbl">這些人的份，是誰幫忙出的？</div>
          <div class="box">${nonPayers.map(id => html`<div class="payrow" key=${id}><${Av} id=${id} size=${30} /><div class="grow"><div class="sm">${nameOf(id)}</div><div class="xs mute num">${orig(r.shares[id], d.currency)}</div></div>
            <span class="xs mute">由</span><${Av} id=${r.pm ? r.pm[id] : ''} size=${26} />
            <select class="psel" aria-label=${nameOf(id) + ' 的份由誰付'} value=${r.pm ? r.pm[id] : ''} onChange=${ev => set(o => ({ paidFor: { ...o.paidFor, [id]: ev.target.value } }))}>${d.payers.map(pid => html`<option key=${pid} value=${pid}>${nameOf(pid)} 幫付</option>`)}</select></div>`)}
            <p class="xs mute" style="margin:6px 2px 0">沒列在這裡的人＝自己付自己的。</p></div>`}`}

      ${isFund && html`<div class="lbl">誰經手<small>誰從公費袋拿錢出來付</small></div><${PersonRow} first=${[me]} value=${d.handler} onPick=${id => set({ handler: id })} />`}

      ${!isFund && html`<div class="lbl">怎麼付的<small>可不選</small></div><div class="seg">${Object.entries(METHOD).map(([k, n]) => html`<button type="button" key=${k} class=${d.method === k ? 'on' : ''} onClick=${() => set(o => ({ method: o.method === k ? '' : k }))}>${n}</button>`)}</div>`}

      ${!r.errs[2] && html`<div class="lbl">記下來之後</div><div class="result">
        ${treat ? html`<p><b>${nameOf(d.payer)}</b> 請客 ${orig(r.amount, d.currency)}，沒有人需要給錢。</p>`
          : isFund ? html`<p>從公費扣 <b>${orig(r.amount, d.currency)}</b>，${r.people.length} 人分攤，不會產生私人欠款。</p>`
          : owes.length ? owes.map(([to, froms]) => html`<div class="owe" key=${to}><div class="row"><${Av} id=${to} size=${30} /><b>${nameOf(to)}</b><span class="sm ink2">付了 ${orig(r.people.filter(id => r.pm[id] === to).reduce((a, id) => a + r.shares[id], 0), d.currency)}，要收回：</span></div>
              ${froms.map(id => html`<div class="oweline" key=${id}><${Av} id=${id} size=${22} /><span class="grow">${nameOf(id)}</span><span>給 ${nameOf(to)}</span><b class="num">${orig(r.shares[id], d.currency)}</b></div>`)}</div>`)
          : html`<p>每個人都付了自己的份，沒有人欠錢（只留紀錄）。</p>`}
        ${owes.length > 0 && selfPaid.length > 0 && html`<p class="sm" style="margin-top:8px">各付各的、不欠誰：${selfPaid.length <= 5 ? selfPaid.map(nameOf).join('、') : selfPaid.length + ' 人'}</p>`}
        <p class="xs ink2" style="margin-top:6px">其他人打開 App 會看到這筆。沒提出異議就算同意，有錯再按「有異議」。</p></div>`}`}
  <//>`;
}

// ───────── 收公費（發起 → 大家陸續繳 → 管理人打勾）─────────
function FundInSheet({ ctx, edit, onClose }) {
  const [d, setD] = useState(() => edit ? { collector: edit.collector, currency: edit.currency, each: String(edit.each || Object.values(edit.shares)[0] || ''), expect: edit.expect.length ? edit.expect : Object.keys(edit.shares), allPaid: false, date: edit.date, note: edit.note || '' }
    : { collector: ctx.keeper || ctx.me, currency: 'JPY', each: '', expect: IDS.slice(), allPaid: false, date: today(), note: '' });
  const set = p => setD(o => ({ ...o, ...p }));
  const each = num(d.each), err = !each ? '輸入每人要繳多少' : !d.expect.length ? '選一下誰要繳' : '';
  const save = () => {
    const paid = edit ? Object.keys(edit.shares).filter(id => d.expect.includes(id)) : d.allPaid ? d.expect : [];
    const e = { id: edit ? edit.id : newId(), type: 'fundIn', at: edit ? edit.at : Date.now(), by: edit ? edit.by : ctx.me, upd: Date.now(), title: '收公費', collector: d.collector, currency: d.currency, each,
      expect: ordered(d.expect), shares: Object.fromEntries(ordered(paid).map(id => [id, each])), date: d.date || today(), note: d.note.trim() };
    ctx.act.saveEntry(e, edit); onClose();
    if (!edit) ctx.open({ k: 'detail', id: e.id });
  };
  return html`<${Sheet} title=${edit ? '修改這次收公費' : '發起收公費'} modal guard=${!edit && num(d.each) > 0} onClose=${onClose} full left="取消"
    footer=${html`<div class=${'hint' + (err ? '' : ' ok')}>${err || `${d.expect.length} 人 × ${orig(each, d.currency)} = ${orig(each * d.expect.length, d.currency)}，交給 ${nameOf(d.collector)} 保管`}</div><button class="btn" disabled=${!!err} onClick=${save}>${edit ? '儲存修改' : '發起，開始收錢'}</button>`}>
    <div class="note">公費是大家先繳到一個池子，之後門票、計程車、一起煮飯這類「全員的花費」都從這裡出，不用每次分帳。</div>
    <div class="lbl">每人繳多少</div>
    <${AmountBox} cur=${d.currency} setCur=${c => set({ currency: c })} value=${d.each} onInput=${v => set({ each: v })} />
    <div class="lbl">交給誰保管<small>公費管理人</small></div>
    <${PersonRow} first=${[ctx.keeper, ctx.me].filter(Boolean)} value=${d.collector} onPick=${id => set({ collector: id })} />
    <div class="lbl">誰要繳<span class="r"><button type="button" class="mini" onClick=${() => set({ expect: IDS.slice() })}>全員</button><button type="button" class="mini" onClick=${() => set({ expect: [] })}>清空</button></span></div>
    <div class="box"><${PeoplePicker} sel=${d.expect} onToggle=${id => set({ expect: d.expect.includes(id) ? d.expect.filter(x => x !== id) : [...d.expect, id] })} /></div>
    ${!edit && html`<button type="button" class=${'treat plain' + (d.allPaid ? ' on' : '')} onClick=${() => set({ allPaid: !d.allPaid })} aria-pressed=${d.allPaid}><div><b>大家都已經繳了</b><span>${d.allPaid ? '全部記成已繳' : '沒開的話，之後誰繳了再一個一個打勾'}</span></div><i class="sw"></i></button>`}
    <div class="two"><div><div class="lbl">日期</div><input class="fld" type="date" value=${d.date} onInput=${e => set({ date: e.target.value })} /></div>
      <div><div class="lbl">備註</div><input class="fld" placeholder="例：第一次收" value=${d.note} onInput=${e => set({ note: e.target.value })} /></div></div>
  <//>`;
}

// ───────── 公費支出／請款：誰先墊 → 全員分攤 → 找管理人領錢 ─────────
function FundOutSheet({ ctx, edit, preset, onClose }) {
  const { me } = ctx, pr = preset || {};
  const payers = ordered([...new Set(ctx.all.filter(e => e.type === 'fundIn' && !e.deleted).flatMap(e => [...e.expect, ...Object.keys(e.shares)]))]);
  const [d, setD] = useState(() => edit ? { title: edit.title || '', cat: edit.cat || 'other', currency: edit.currency, rows: Object.entries(claimsOf(edit)).map(([id, v]) => ({ id, amt: String(v) })), people: edit.people.length ? edit.people : Object.keys(edit.shares), date: edit.date, note: edit.note || '' }
    : { title: pr.title || '', cat: pr.cat || 'ticket', currency: pr.currency || 'JPY', rows: [{ id: me, amt: pr.amount ? String(pr.amount) : '' }], people: pr.people && pr.people.length ? pr.people : [], date: pr.date || today(), note: '' });
  const groups = useMemo(() => { const m = {}; ctx.all.filter(e => e.type === 'expense' && !e.deleted && e.people.length > 1 && e.people.length < IDS.length && (e.by === me || e.people.includes(me))).sort((a, b) => b.at - a.at).slice(0, 40).forEach((e, i) => { const k = e.people.slice().sort().join(','); m[k] = m[k] || { k, ids: e.people.slice().sort(), n: 0, first: i }; m[k].n++; });
    return Object.values(m).sort((a, b) => (a.first === 0 ? -1 : b.first === 0 ? 1 : b.n - a.n || a.first - b.first)).slice(0, 3); }, []);
  const set = patch => setD(o => ({ ...o, ...(typeof patch === 'function' ? patch(o) : patch) }));
  const [pick, setPick] = useState(-1), [who, setWho] = useState(!edit);
  const cat = CAT[d.cat] || CAT.other, total = d.rows.reduce((a, r) => a + num(r.amt), 0);
  const ids = d.rows.map(r => r.id), dupRow = ids.some((id, i) => ids.indexOf(id) !== i);
  const err = !total ? '輸入先墊了多少錢' : d.rows.some(r => !r.id) ? '選一下是誰先墊的' : dupRow ? '同一個人請合併成一列' : !d.people.length ? '點一下這筆有誰的份（全團都有就按「全員」）' : '';
  const keeper = ctx.keeper;
  const save = () => {
    const claims = Object.fromEntries(d.rows.filter(r => num(r.amt) > 0).map(r => [r.id, num(r.amt)]));
    const people = ordered(d.people);
    const e = { id: edit ? edit.id : newId(), type: 'expense', fund: true, at: edit ? edit.at : Date.now(), by: edit ? edit.by : me, upd: Date.now(), title: d.title.trim() || cat.name, cat: d.cat, currency: d.currency, amount: total,
      claims, mode: 'equal', people, shares: splitEqual(total, people), date: d.date || today(), note: d.note.trim() };
    // 管理人自己墊的 → 直接視為已從公費拿；修改時保留仍然有效的發款紀錄
    const reimb = {}; for (const id of Object.keys(claims)) { if (edit && edit.reimb[id] && claimsOf(edit)[id] === claims[id]) reimb[id] = edit.reimb[id]; else if (keeper && id === keeper) reimb[id] = keeper; }
    e.reimb = reimb;
    ctx.act.saveEntry(e, edit); onClose();
  };
  return html`<${Sheet} title=${edit ? '修改公費支出' : '公費支出・請款'} modal guard=${!edit && !!(d.title.trim() || d.rows.some(r => num(r.amt) > 0))} onClose=${onClose} full left="取消"
    footer=${html`<div class=${'hint' + (err ? '' : ' ok')}>${err || `公費出 ${orig(total, d.currency)}，${d.people.length} 人分攤，每人約 ${orig(Math.floor(total / d.people.length), d.currency)}`}</div><button class="btn" disabled=${!!err} onClick=${save}>${edit ? '儲存修改' : '送出請款'}</button>`}>
    <div class="note">先自己墊錢買，再記在這裡向公費請款；${keeper ? html`找管理人 <b>${nameOf(keeper)}</b> 領錢` : '找公費管理人領錢'}，他按「已發款」就完成。</div>
    <div class="lbl">買了什麼</div>
    <${CatCards} value=${d.cat} onPick=${id => set({ cat: id })} />
    <div class="hscroll" style="margin-top:10px">${cat.presets.map(([, n]) => html`<button type="button" key=${n} class=${'pre' + (d.title === n ? ' on' : '')} onClick=${() => set({ title: n })}>${n}</button>`)}</div>
    <input class="fld" style="margin-top:10px" placeholder="例如：清水寺門票、計程車、晚餐食材" value=${d.title} onInput=${e => set({ title: e.target.value })} />

    <div class="lbl">誰先墊了多少<small>分搭計程車可以一人一列</small></div>
    <div class="box">${d.rows.map((r, i) => html`<div class="iitem" key=${i}>
      <div class="claimrow"><button type="button" class="whobtn" onClick=${() => setPick(pick === i ? -1 : i)}><${Av} id=${r.id} size=${34} /><span class="ell">${r.id ? nameOf(r.id) : '選人'}</span><${Ico} n="swap" /></button>
        <span class="ink2">${sym(d.currency)}</span><input inputmode="numeric" pattern="[0-9]*" placeholder="0" value=${r.amt} onInput=${e => set(o => ({ rows: o.rows.map((x, k) => (k === i ? { ...x, amt: digits(e.target.value) } : x)) }))} />
        ${d.rows.length > 1 && html`<button type="button" class="x" aria-label="刪除這一列" onClick=${() => { set(o => ({ rows: o.rows.filter((_, k) => k !== i) })); setPick(-1); }}>×</button>`}</div>
      ${pick === i && html`<div style="padding:8px 0 2px"><${PeoplePicker} sel=${[r.id]} onToggle=${id => { set(o => ({ rows: o.rows.map((x, k) => (k === i ? { ...x, id } : x)) })); setPick(-1); }} /></div>`}</div>`)}
      <button type="button" class="btn ghost sm2" style="width:100%;margin-top:12px" onClick=${() => { set(o => ({ rows: [...o.rows, { id: '', amt: '' }] })); setPick(d.rows.length); }}>＋ 還有別人也墊了（例如另一台計程車）</button>
      ${d.rows.length > 1 && html`<div class="sumline"><b class="serif">合計</b><b class="num">${orig(total, d.currency)}</b></div>`}
      <div class="conv" style="margin-top:8px"><span>${total ? `≈ ${money(toCents(total, d.currency, RATE), other(d.currency))}` : ''}</span><${CurSeg} value=${d.currency} onChange=${c => set({ currency: c })} /></div></div>

    <div class="lbl">這筆有誰的份<small>只從這些人的公費裡平均扣</small>${edit && html`<span class="r"><button type="button" class="mini" onClick=${() => setWho(!who)}>${who ? '收合' : '修改'}</button></span>`}</div>
    ${who ? html`<div class="hscroll grps" style="margin-bottom:10px"><button type="button" class=${'grp' + (d.people.length === IDS.length ? ' on' : '')} onClick=${() => set({ people: IDS.slice() })}><span>全員 ${IDS.length} 人</span></button>
        ${groups.map((g, i) => html`<button type="button" key=${g.k} class=${'grp' + (d.people.slice().sort().join(',') === g.k ? ' on' : '')} onClick=${() => set({ people: g.ids.slice() })}><${Avs} ids=${ordered(g.ids, me)} max=${4} /><span>${i === 0 && g.first === 0 ? '同上一筆' : '常用'} · ${g.ids.length} 人</span></button>`)}
        ${d.people.length > 0 && html`<button type="button" class="grp" onClick=${() => set({ people: [] })}><span>清空</span></button>`}</div>
      <div class="box"><div class="xs ink2" style="margin-bottom:6px">${d.people.length ? `已選 ${d.people.length} 人` : '還沒選人，點頭像勾選'}</div>
      <${PeoplePicker} sel=${d.people} onToggle=${id => set(o => ({ people: o.people.includes(id) ? o.people.filter(x => x !== id) : [...o.people, id] }))} /></div>`
      : html`<button type="button" class="box row" style="width:100%;text-align:left" onClick=${() => setWho(true)}><${Avs} ids=${ordered(d.people)} max=${8} /><span class="grow sm ink2" style="text-align:right">${d.people.length === IDS.length ? '全員' : ''} ${d.people.length} 人平均分攤</span></button>`}
    <div class="two"><div><div class="lbl">日期</div><input class="fld" type="date" value=${d.date} onInput=${e => set({ date: e.target.value })} /></div>
      <div><div class="lbl">備註</div><input class="fld" placeholder="可不填" value=${d.note} onInput=${e => set({ note: e.target.value })} /></div></div>
  <//>`;
}

// ───────── 轉帳／私下借還（選填）─────────
// ───────── 債主自己記：誰欠我多少、什麼項目（對方沒提異議就算同意）─────────
function OweSheet({ ctx, onClose }) {
  const { me } = ctx;
  const [d, setD] = useState({ dir: 'in', title: '', people: [], amt: {}, same: '', currency: 'JPY', date: today(), note: '' });
  const set = patch => setD(o => ({ ...o, ...(typeof patch === 'function' ? patch(o) : patch) }));
  const total = d.people.reduce((a, id) => a + num(d.amt[id]), 0), missing = d.people.filter(id => !(num(d.amt[id]) > 0));
  const out = d.dir === 'out';
  const err = !d.people.length ? (out ? '點一下是誰幫你付的' : '點一下是誰欠你錢') : missing.length ? (out ? '填一下金額' : `還有 ${missing.length} 人沒填金額`) : !d.title.trim() ? '寫一下是什麼項目，對方才看得懂' : '';
  const toggle = id => set(o => (o.dir === 'out' ? { people: o.people[0] === id ? [] : [id], amt: { [id]: o.amt[o.people[0]] || o.amt[id] || '' } } : o.people.includes(id) ? { people: o.people.filter(x => x !== id) } : { people: [...o.people, id], amt: { ...o.amt, [id]: o.amt[id] || o.same } }));
  const save = () => { const now = Date.now(), people = ordered(d.people);
    if (out) ctx.act.saveEntry({ id: newId(), type: 'expense', at: now, by: me, upd: now, title: d.title.trim(), cat: 'other', currency: d.currency, amount: total, date: d.date || today(), note: d.note.trim(), mode: 'custom', payer: people[0], people: [me], shares: { [me]: total }, owed: true });
    else ctx.act.saveEntry({ id: newId(), type: 'expense', at: now, by: me, upd: now, title: d.title.trim(), cat: 'other', currency: d.currency, amount: total, date: d.date || today(), note: d.note.trim(), mode: 'custom', payer: me, people, shares: Object.fromEntries(people.map(id => [id, num(d.amt[id])])), owed: true });
    onClose(); };
  return html`<${Sheet} title="代墊" modal guard=${!!(d.title.trim() || d.people.length)} onClose=${onClose} full left="取消"
    footer=${html`<div class=${'hint' + (err ? '' : ' ok')}>${err || `${out ? `你要給 ${nameOf(d.people[0])}` : `${d.people.length} 人共欠你`} ${orig(total, d.currency)}（≈ ${money(toCents(total, d.currency, RATE), other(d.currency))}），沒提異議就算同意`}</div><button class="btn" disabled=${!!err} onClick=${save}>記下來</button>`}>
    <div class="seg">${[['in', '我幫別人付（他欠我）'], ['out', '別人幫我付（我欠他）']].map(([k, n]) => html`<button type="button" key=${k} class=${d.dir === k ? 'on' : ''} onClick=${() => set({ dir: k, people: [], amt: {}, same: '' })}>${n}</button>`)}</div>
    <div class="note" style="margin-top:12px">${out ? '別人先幫你付了？自己記上去，對方不用再記一次。' : '你先墊了錢、或幫人代買？記上去對方打開就會看到，'}<b>${out ? '' : '不用等他按同意'}</b>${out ? '' : '；他覺得不對可以提異議。'}</div>
    <div class="lbl">什麼項目</div><input class="fld" placeholder="例如：昨天的計程車、幫忙代買的藥妝" maxlength="60" value=${d.title} onInput=${e => set({ title: e.target.value })} />
    <div class="lbl">${out ? '誰幫我付的' : '誰欠我'}<small>${d.people.length ? `已選 ${d.people.length} 人` : out ? '點一個人' : '點頭像勾選，可以選好幾個'}</small></div>
    <div class="box"><${PeoplePicker} sel=${d.people} hide=${[me]} onToggle=${toggle} /></div>
    ${d.people.length > 0 && html`<div class="lbl">${out ? '我欠多少' : '每個人欠多少'}<small>${d.currency === 'TWD' ? '用台幣輸入，會照鎖定匯率換成日圓記帳' : '日圓'}</small><span class="r"><${CurSeg} value=${d.currency} onChange=${c => set({ currency: c })} /></span></div>
      <div class="box">${d.people.length > 1 && html`<div class="crow same"><span class="grow sm ink2">每個人都一樣的話，填這格</span><span class="mute sm">${sym(d.currency)}</span><input inputmode="numeric" pattern="[0-9]*" placeholder="0" value=${d.same} onInput=${e => { const v = digits(e.target.value); set(o => ({ same: v, amt: Object.fromEntries(o.people.map(id => [id, v])) })); }} /></div>`}
        ${ordered(d.people).map(id => html`<div class="crow" key=${id}><${Av} id=${id} size=${32} /><span class="grow">${nameOf(id)}</span><span class="mute sm">${sym(d.currency)}</span><input inputmode="numeric" pattern="[0-9]*" placeholder="0" aria-label=${nameOf(id) + ' 欠多少'} value=${d.amt[id] || ''} onInput=${e => set(o => ({ amt: { ...o.amt, [id]: digits(e.target.value) } }))} /></div>`)}
        ${d.people.length > 1 && html`<div class="sumline"><b class="serif">合計</b><b class="num">${orig(total, d.currency)}<span class="xs ink2" style="font-family:var(--sans);font-weight:400">　≈ ${money(toCents(total, d.currency, RATE), other(d.currency))}</span></b></div>`}</div>`}
    <div class="two"><div><div class="lbl">日期</div><input class="fld" type="date" value=${d.date} onInput=${e => set({ date: e.target.value })} /></div>
      <div><div class="lbl">備註</div><input class="fld" placeholder="可不填" maxlength="80" value=${d.note} onInput=${e => set({ note: e.target.value })} /></div></div>
  <//>`;
}
function TransferSheet({ ctx, edit, preset, onClose }) {
  const [d, setD] = useState(() => edit ? { from: edit.from, to: edit.to, currency: edit.currency, amount: String(edit.amount), title: edit.title || '', date: edit.date }
        : { from: (preset && preset.from) || ctx.me, to: (preset && preset.to) || '', currency: 'JPY', amount: preset && preset.amount ? String(preset.amount) : '', title: '還款', date: today() });
  const set = p => setD(o => ({ ...o, ...p }));
  const err = !num(d.amount) ? '輸入金額' : !d.to ? '選一下給誰' : d.from === d.to ? '不能自己給自己' : '';
  const save = () => {
    const e = { id: edit ? edit.id : newId(), type: 'transfer', at: edit ? edit.at : Date.now(), by: edit ? edit.by : ctx.me, upd: Date.now(), title: d.title.trim() || '轉帳', from: d.from, to: d.to, currency: d.currency, amount: num(d.amount), date: d.date || today() };
    if (edit && edit.settle) e.settle = true;
    ctx.act.saveEntry(e, edit); onClose();
  };
  return html`<${Sheet} title="登記轉帳／借還款" guard=${!edit && !(preset && preset.amount) && num(d.amount) > 0} onClose=${onClose} full left="取消"
    footer=${html`<div class=${'hint' + (err ? '' : ' ok')}>${err || `${nameOf(d.from)} 給 ${nameOf(d.to)} ${orig(num(d.amount), d.currency)}`}</div><button class="btn" disabled=${!!err} onClick=${save}>記下來</button>`}>
    <p class="sm mute" style="margin:2px 2px 0">有人先還錢、或私下借錢想留紀錄時用；登記後會算進結算。</p>
    <div class="seg" style="margin-top:12px">${['還款', '借款', '代收代付'].map(n => html`<button type="button" class=${d.title === n ? 'on' : ''} onClick=${() => set({ title: n })}>${n}</button>`)}</div>
    <div class="lbl">金額</div><${AmountBox} cur=${d.currency} setCur=${c => set({ currency: c })} value=${d.amount} onInput=${v => set({ amount: v })} />
    <div class="lbl">誰拿錢出來</div><${PersonRow} value=${d.from} onPick=${id => set({ from: id })} />
    <div class="lbl">給誰</div><${PersonRow} value=${d.to} onPick=${id => set({ to: id })} />
    <div class="lbl">日期</div><input class="fld" type="date" value=${d.date} onInput=${e => set({ date: e.target.value })} />
  <//>`;
}

// ───────── 個人記帳（備註、收據照片）─────────
// 把照片縮到長邊 1280px 的 JPEG，手機拍的大圖也只剩一兩百 KB
function shrinkImage(file) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { const k = Math.min(1, 1280 / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
      let out = cv.toDataURL('image/jpeg', 0.72); // 太大的話逐步降畫質、縮尺寸，確保一定傳得上去
      for (const [sc, q] of [[1, 0.6], [0.8, 0.6], [0.65, 0.55], [0.5, 0.5]]) { if (out.length < 450000) break; const c2 = document.createElement('canvas'); c2.width = Math.round(cv.width * sc); c2.height = Math.round(cv.height * sc); c2.getContext('2d').drawImage(cv, 0, 0, c2.width, c2.height); out = c2.toDataURL('image/jpeg', q); }
      ok(out); };
    img.onerror = () => { URL.revokeObjectURL(url); no(new Error('讀不到這張圖片')); };
    img.src = url;
  });
}
function Photo({ ctx, id, onZoom }) {
  const [src, setSrc] = useState(null);
  useEffect(() => { let on = true; setSrc(null); ctx.store.getBlob(id).then(v => on && setSrc(v || '')); return () => { on = false; }; }, [id]);
  return src ? html`<img class="photo" src=${src} alt="照片" onClick=${() => onZoom && onZoom(src)} />` : html`<div class="photo ph">${src === '' ? '照片還沒傳上來（拍的人有網路後就會出現）' : '照片載入中…'}</div>`;
}
function PhotoView({ ctx, id }) { const [zoom, setZoom] = useState(''); return html`<div style="margin-bottom:14px"><${Photo} ctx=${ctx} id=${id} onZoom=${setZoom} />${zoom && html`<div class="zoom" onClick=${() => setZoom('')}><img src=${zoom} alt="照片" /></div>`}</div>`; }
function PhotoField({ ctx, value, onChange, onBusy, label = '加一張照片' }) {
  const [busy, setB] = useState(false), [zoom, setZoom] = useState('');
  const setBusy = v => { setB(v); onBusy && onBusy(v); };
  const pick = async ev => {
    const f = ev.target.files && ev.target.files[0]; ev.target.value = '';
    if (!f) return;
    setBusy(true);
    try { const data = await shrinkImage(f), id = newId(); if (await ctx.store.putBlob(id, data)) onChange(id); else ctx.toast('照片存不下來，手機空間可能滿了', STK.gasp); }
    catch (e) { ctx.toast('這張圖片讀不到，換一張試試', STK.gasp); }
    setBusy(false);
  };
  return html`${value ? html`<div class="photobox"><${Photo} ctx=${ctx} id=${value} onZoom=${setZoom} /><div class="two" style="margin-top:8px"><label class="btn ghost sm2 filebtn">換一張<input type="file" accept="image/*" onChange=${pick} /></label><button type="button" class="btn ghost sm2" onClick=${() => onChange('')}>拿掉照片</button></div></div>`
      : html`<label class=${'addphoto filebtn' + (busy ? ' busy' : '')}><${Ico} n="camera" /><span>${busy ? '處理中…' : label}</span><input type="file" accept="image/*" disabled=${busy} onChange=${pick} /></label>`}
    ${zoom && html`<div class="zoom" onClick=${() => setZoom('')}><img src=${zoom} alt="照片" /></div>`}`;
}
// ───────── 先拍起來，晚上再分 ─────────
function DraftSheet({ ctx, onClose }) {
  const [d, setD] = useState({ img: '', note: '', amount: '', payer: ctx.me });
  const set = p => setD(o => ({ ...o, ...p }));
  const [busy, setBusy] = useState(false);
  const err = busy ? '照片上傳中…' : !d.img && !d.note.trim() && !num(d.amount) ? '拍張收據，或至少寫一句是什麼' : '';
  const save = () => { const now = Date.now(); ctx.act.saveEntry({ id: newId(), type: 'draft', by: ctx.me, at: now, upd: now, date: today(), note: d.note.trim(), payer: d.payer, ...(num(d.amount) ? { amount: num(d.amount), currency: 'JPY' } : {}), ...(d.img ? { img: d.img } : {}) }); ctx.toast('收據先收好了！', STK.read, 'draft'); onClose(); };
  return html`<${Sheet} title="先拍起來，晚點再分" modal guard=${!!(d.img || d.note.trim() || num(d.amount))} onClose=${onClose} full left="取消"
    footer=${html`<div class=${'hint' + (err ? '' : ' ok')}>${err || '會放在首頁「還沒分的收據」，大家都看得到，之後再點進去分'}</div><button class="btn" disabled=${!!err} onClick=${save}>先收著</button>`}>
    <div class="note">結帳當下來不及分？先拍收據、記一下誰付的，晚上回飯店再慢慢分。</div>
    <div class="lbl">收據或發票</div><${PhotoField} ctx=${ctx} value=${d.img} onChange=${v => set({ img: v })} onBusy=${setBusy} label="拍照或從相簿選" />
    <div class="lbl">誰付的</div><${PersonRow} first=${[ctx.me]} value=${d.payer} onPick=${id => set({ payer: id })} />
    <div class="lbl">這是什麼<small>可不填</small></div><input class="fld" placeholder="例如：燒肉店、超市採買" maxlength="60" value=${d.note} onInput=${e => set({ note: e.target.value })} />
    <div class="lbl">大概多少錢<small>可不填，之後再補</small></div><${AmountBox} cur="JPY" setCur=${() => {}} value=${d.amount} onInput=${v => set({ amount: v })} noSwitch />
  <//>`;
}

function PersonalSheet({ ctx, edit, onClose }) {
  const [d, setD] = useState(() => edit ? { title: edit.title, cat: edit.cat, currency: edit.currency, amount: String(edit.amount), date: edit.date, note: edit.note || '', img: edit.img || '' }
    : { title: '', cat: 'shop', currency: 'JPY', amount: '', date: today(), note: '', img: '' });
  const set = p => setD(o => ({ ...o, ...p }));
  const [busy, setBusy] = useState(false);
  const cat = CAT[d.cat] || CAT.other, err = busy ? '照片上傳中…' : !num(d.amount) ? '輸入金額就可以了' : '';
  const save = () => { ctx.act.saveEntry({ id: edit ? edit.id : newId(), type: 'personal', owner: ctx.me, by: ctx.me, at: edit ? edit.at : Date.now(), upd: Date.now(), title: d.title.trim() || cat.name, cat: d.cat, currency: d.currency, amount: num(d.amount), date: d.date || today(), note: d.note.trim(), ...(d.img ? { img: d.img } : {}) }, edit); onClose(); };
  return html`<${Sheet} title=${edit ? '修改個人花費' : '個人花費'} modal guard=${!edit && !!(d.title.trim() || num(d.amount) || d.note.trim() || d.img)} onClose=${onClose} full left="取消"
    right=${edit && html`<button style="color:var(--minus)" onClick=${() => ctx.confirm({ text: `確定刪除「${edit.title}」？`, ok: '刪除', img: STK.gasp, onOk: () => { ctx.act.removeEntry(edit); onClose(); } })}>刪除</button>`}
    footer=${html`<div class=${'hint' + (err ? '' : ' ok')}>${err || '只放在你自己的「我的」頁，不會算進大家的分帳'}</div><button class="btn" disabled=${!!err} onClick=${save}>${edit ? '儲存修改' : '記下來'}</button>`}>
    <${CatCards} value=${d.cat} onPick=${id => set({ cat: id })} />
    <div class="hscroll" style="margin-top:10px">${cat.presets.map(([, n]) => html`<button type="button" key=${n} class=${'pre' + (d.title === n ? ' on' : '')} onClick=${() => set({ title: n })}>${n}</button>`)}</div>
    <div class="lbl">買了什麼</div><input class="fld" placeholder=${`例如：${cat.presets[0][1]}`} value=${d.title} onInput=${e => set({ title: e.target.value })} />
    <div class="lbl">金額</div><${AmountBox} cur=${d.currency} setCur=${c => set({ currency: c })} value=${d.amount} onInput=${v => set({ amount: v })} />
    <div class="lbl">備註<small>例如：這一單回家要跟誰收、幫誰代買</small></div>
    <textarea class="fld" rows="2" maxlength="300" placeholder="可不填" value=${d.note} onInput=${e => set({ note: e.target.value })}></textarea>
    <div class="lbl">照片<small>收據或商品，拍照或從相簿選</small></div>
    <${PhotoField} ctx=${ctx} value=${d.img} onChange=${v => set({ img: v })} onBusy=${setBusy} />
    <div class="lbl">日期</div><input class="fld" type="date" value=${d.date} onInput=${e => set({ date: e.target.value })} />
  <//>`;
}

// ───────── 退稅專區（2026/11/1 起的新制：先付含稅價，出境過海關後才退）─────────
const TAX_STEPS = [['在店裡', '找有 Tax-free 標誌的店，同一天同一家買滿 ¥5,000（未稅）。出示護照、付「含稅價」，照店員說的登記退款方式（信用卡等）。'],
  ['帶著走', '免稅品和收據放在一起，消耗品（零食、藥妝）在日本不要拆、不要用。一張收據少一樣東西，整張都不退。'],
  ['機場：先海關、後託運', '到機場先找海關的退稅機刷護照（要在購買後 90 天內）。綠燈就完成；紅燈把商品拿去給海關人員看。之後才託運行李。'],
  ['等退款', '退款由店家或退稅業者退回你登記的方式，可能晚幾天才到；也有機場可以領現金（會扣手續費）。收據留到錢進來為止。']];
const TAX_CHECK = [['pp', '護照是買東西時用的那一本'], ['bag', '免稅品全部放隨身行李，沒有塞進託運箱'], ['seal', '零食、藥妝等消耗品都沒有拆封'], ['rc', '每張收據正本都跟商品放在一起'], ['vjw', 'Visit Japan Web 先設定好（可在手機看海關結果）'], ['time', '機場多留 30 分鐘，先過海關退稅機再託運']];
const TAX_ST = ['還沒過海關', '海關已確認', '退款已入帳'];
function TaxSheet({ ctx, onClose }) {
  const { me, all, cur } = ctx;
  const items = all.filter(e => e.type === 'tax' && e.owner === me && !e.deleted).sort((a, b) => b.at - a.at);
  const chk = all.find(e => e.id === 'tfc-' + me), done = (chk && chk.done) || {};
  const est = items.reduce((a, e) => a + Math.floor((e.amount || 0) * 10 / 110), 0), wait = items.filter(e => (e.st || 0) < 2).length;
  return html`<${Sheet} title="退稅收據" onClose=${onClose} full footer=${html`<button class="btn" onClick=${() => ctx.open({ k: 'taxAdd' })}>拍一張免稅收據存起來</button>`}>
    <div class="note warn"><b>照片只是備份，收據正本一定要留著。</b>過海關時要拿得出正本和商品；退款還沒入帳前都不要丟。</div>
    <div class="card" style="margin-top:12px"><div class="row"><img src=${STK.bag} alt="" style="width:72px" /><div class="grow"><div class="sm ink2">我存了 ${items.length} 張，預估可退</div><div class="num" style="font-size:26px;color:var(--navy)">${money(est * 100, cur)}</div><div class="xs ink2">以 10% 估算，食品飲料是 8%；${!items.length ? '還沒存任何收據' : wait ? `還有 ${wait} 張沒退完` : '都處理完了'}</div></div></div></div>
    <button class="card row" style="margin-top:12px;width:100%;text-align:left" onClick=${() => ctx.open({ k: 'shops' })}><span class="ico c-fund sm"><${Ico} n="coin" /></span><span class="grow"><b style="color:var(--navy)">優惠券條碼・各家手續費</b><span class="xs ink2" style="display:block">唐吉訶德、Bic Camera、松本清…結帳前先打開</span></span><span class="chev">›</span></button>
    <div class="sec"><div class="sec-h"><h2>我的免稅收據</h2></div>
      ${items.length ? html`<div class="list">${items.map(e => html`<button class="item" key=${e.id} onClick=${() => ctx.open({ k: 'taxAdd', edit: e })}><div class="ico c-shop"><${Ico} n="shop" /></div><div class="grow"><div class="t ell">${e.shop || '免稅購物'}<span class=${'tag ' + ((e.st || 0) === 2 ? 'ok' : (e.st || 0) === 1 ? '' : 'no')}>${TAX_ST[e.st || 0]}</span></div><div class="s ell">${dayLabel(e.date).md}${e.method ? ` · 退到${e.method}` : ''}${e.img ? ' · 有照片' : ''}</div></div><div class="amt"><b>${disp(e.amount || 0, 'JPY')}</b><span>約退 ${disp(Math.floor((e.amount || 0) * 10 / 110), 'JPY')}</span></div></button>`)}</div>`
        : html`<div class="card row"><img src=${STK.shop} alt="" style="width:76px" /><div class="sm ink2">在免稅店買東西時，把收據（和退款登記畫面或 QR code）拍下來存在這裡，離境那天一張一張對。</div></div>`}</div>
    <div class="sec"><div class="sec-h"><h2>離境那天的檢查表</h2><span class="xs ink2">${TAX_CHECK.filter(x => done[x[0]]).length} / ${TAX_CHECK.length}</span></div>
      <div class="card todo">${TAX_CHECK.map(([k, t]) => html`<div class=${'trow' + (done[k] ? ' done' : '')} key=${k}><button type="button" class="tck" aria-pressed=${!!done[k]} aria-label=${t} onClick=${() => ctx.act.taxCheck(k, !done[k], !!chk)}>${done[k] && html`<${Ico} n="check" />`}</button><span class="grow">${t}</span></div>`)}</div></div>
    <div class="sec"><div class="sec-h"><h2>新制怎麼退<span class="en">2026/11/1 起</span></h2></div>
      <div class="card">${TAX_STEPS.map(([t, d], i) => html`<div class="gstep" key=${t}><i>${i + 1}</i><div><b>${t}</b><p>${d}</p></div></div>`)}
        <p class="xs ink2" style="margin-top:8px">以上是 2026 年 11 月的一般規則整理，各機場、各店家的細節以現場和官方公告為準。</p></div></div>
  <//>`;
}
// ───────── 優惠券條碼＋退稅公司手續費（2026/11 查）─────────
const L = 'https://linshibi.com/?p=27381';
const COUPONS = [
  { n: '唐吉訶德', en: 'Don Quijote', off: '含稅滿 ¥11,000 折 5%、滿 ¥33,000 折 7%', fee: '退稅手續費 0（機場領現金除外）', op: 'J-TaxRefund', exp: '沒有期限', tip: '條碼是現場產生的，截圖不能用，手機要有網路。結帳前就先給店員看。',
    links: [['條碼 1', 'https://japanportal.donki-global.com/coupon/?ptcd=0054000103'], ['條碼 2', 'https://japanportal.donki-global.com/coupon/?ptcd=0076000203'], ['條碼 3', 'https://japanportal.donki-global.com/coupon/?ptcd=0026000103'], ['條碼 4', 'https://reurl.cc/54yOlV']] },
  { n: 'Bic Camera', en: '含 Kojima、Sofmap', off: '未稅滿 ¥5,000：電器 7%、藥妝日用品 5%、清酒 3%', fee: '退稅手續費 0', op: 'J-TaxRefund', exp: '到 2027/4/30', tip: 'Apple、Switch 主機、勞力士等不折。條碼掃不到就把圖放大、螢幕調亮。',
    links: [['條碼 1', 'https://japantravel.navitime.com/zh-tw/area/jp/guide/NTCbiccamera001-zh-tw/'], ['條碼 2', 'https://reurl.cc/XRy9rR'], ['條碼 3', 'https://www.letsgojp.com/archives/2059/'], ['條碼 4', 'https://linshibi.com/?p=20013']] },
  { n: '松本清', en: 'Matsumoto Kiyoshi', off: '滿 ¥10,000 折 3%、¥30,000 折 5%、¥50,000 折 7%', fee: '手續費約 0.33%', op: 'J-TaxRefund', exp: '到 2027/3/31', tip: '', links: [['條碼 1', 'https://reurl.cc/ZVvMgM'], ['備用（總整理）', L]] },
  { n: 'Cocokara Fine', en: '', off: '滿 ¥10,000 折 3%、¥30,000 折 5%、¥50,000 折 7%', fee: '手續費約 0.33%', op: 'J-TaxRefund', exp: '到 2027/3/31', tip: '跟松本清是不同張券。', links: [['條碼 1', 'https://reurl.cc/xvAkGV'], ['備用（總整理）', L]] },
  { n: 'SUNDRUG 尚都樂客', en: '', off: '滿 ¥10,000 折 3%、¥30,000 折 5%、¥50,000 折 7%', fee: '退稅手續費 0', op: '', exp: '沒有期限', tip: '', links: [['條碼 1', 'https://reurl.cc/lyAXWE'], ['備用（總整理）', L]] },
  { n: '鶴羽藥妝', en: 'TSURUHA', off: '滿 ¥10,000 折 3%、¥30,000 折 5%、¥50,000 折 7%', fee: '退稅手續費 0', op: 'J-TaxRefund', exp: '沒有期限', tip: '', links: [['條碼 1', 'https://reurl.cc/VMlerQ'], ['備用（總整理）', L]] },
  { n: 'SUGI 杉藥局', en: '', off: '滿 ¥10,000 折 4%、¥30,000 折 6%、¥50,000 折 8%', fee: '每筆約 ¥160', op: 'Global Blue', exp: '到 2027/2/28', tip: '', links: [['條碼 1', 'https://reurl.cc/nq5Xae'], ['備用（總整理）', L]] },
  { n: '大國藥妝', en: 'Daikoku', off: '滿 ¥10,000 折 3%、¥30,000 折 5%、¥50,000 折 8%', fee: '退稅手續費 0', op: '', exp: '', tip: '只收官方臉書上的那張券。', links: [['官方臉書券', 'https://www.facebook.com/share/p/1AhZSxq8Ai/'], ['備用（總整理）', L]] },
  { n: '多慶屋', en: 'Takeya', off: '滿 ¥5,000 折 5%、¥30,000 折 7%', fee: '退稅手續費 0', op: 'J-TaxRefund', exp: '到 2027/4/30', tip: '', links: [['條碼 1', 'https://reurl.cc/kygQpK'], ['備用（總整理）', L]] }];
const OPERATORS = [
  ['J-TaxRefund', '網頁登記，不用裝 App', [['唐吉訶德、Bic Camera、多慶屋、鶴羽', '0'], ['松本清、Cocokara Fine', '約 0.33%'], ['UNIQLO、GU、東武百貨', '約 1%'], ['駿河屋', '4%']]],
  ['Global Blue', '百貨公司最常見', [['高島屋', '約 1.55%'], ['大丸、松坂屋、阪急、Yodobashi', '約 2.3%'], ['SUGI 杉藥局', '每筆約 ¥160']]],
  ['PIE VAT', '要裝 App', [['三井 Outlet、LaLaport', '1.5%'], ['澀谷 109', '1.55%'], ['Montbell', '2～3%']]],
  ['JPrefund', '另收匯款費', [['3COINS', '每張 ¥320'], ['FANCL', '3.5%']]],
  ['Planet', '沖繩較常見', [['AEON 永旺', '1.5%']]],
  ['Ocean', 'LINE 登記', [['Animate 安利美特', '2.1%＋提領費']]]];
function ShopSheet({ ctx, onClose }) {
  return html`<${Sheet} title="優惠券・退稅公司" onClose=${onClose} full>
    <div class="note warn"><b>先出示優惠券，再結帳。</b>折扣券和退稅是兩回事：券在店裡現折，消費稅要到機場過海關後才退。</div>
    <div class="sec"><div class="sec-h"><h2>優惠券條碼<span class="en">點開就是條碼</span></h2></div>
      ${COUPONS.map(c => html`<div class="card cpn" key=${c.n}><div class="row" style="align-items:baseline;gap:8px"><b class="cn">${c.n}</b>${c.en && html`<span class="xs ink2 ell">${c.en}</span>`}</div>
        <div class="co">${c.off}</div><div class="xs ink2">${c.fee}${c.op ? `（${c.op}）` : ''}${c.exp ? `　·　券${c.exp}` : ''}</div>${c.tip && html`<div class="xs ctip">${c.tip}</div>`}
        <div class="clinks">${c.links.map(([t, u], i) => html`<a key=${u} class=${i ? 'mini' : 'btn sm2'} href=${u} target="_blank" rel="noopener noreferrer">${i ? t : '開啟條碼'}</a>`)}</div></div>`)}
      <p class="xs ink2" style="margin-top:10px">條碼由各店或合作網站提供，一個打不開就換下一個。折扣和期限店家可能隨時調整，以現場為準。</p></div>
    <div class="sec"><div class="sec-h"><h2>退稅公司與手續費</h2></div>
      <div class="note">用哪一家是店決定的，不能自己選。百分比多半是算在<b>未稅購物金額</b>上，所以 1.5% 大約等於退稅金額少掉一成半。在機場領現金會再扣 5～12%，退回信用卡最划算。</div>
      ${OPERATORS.map(([n, d, rows]) => html`<div class="card ops" key=${n}><div class="row" style="align-items:baseline;gap:8px"><b class="cn">${n}</b><span class="xs ink2">${d}</span></div>${rows.map(([a, b]) => html`<div class="oprow" key=${a}><span class="grow">${a}</span><b>${b}</b></div>`)}</div>`)}
      <p class="xs ink2" style="margin-top:10px">2026 年 11 月整理自媒體與部落客的彙整，部分店家還沒正式公告，實際以結帳時店員說明為準。</p></div>
  <//>`;
}
function TaxAddSheet({ ctx, edit, onClose }) {
  const [d, setD] = useState(() => edit ? { shop: edit.shop || '', amount: String(edit.amount || ''), method: edit.method || '', img: edit.img || '', img2: edit.img2 || '', note: edit.note || '', st: edit.st || 0, date: edit.date }
    : { shop: '', amount: '', method: '信用卡', img: '', img2: '', note: '', st: 0, date: today() });
  const set = p => setD(o => ({ ...o, ...p }));
  const [busy, setBusy] = useState(false);
  const err = busy ? '照片上傳中…' : !d.img && !d.shop.trim() ? '拍一張收據，或至少寫店名' : '';
  const back = () => ctx.open({ k: 'tax' });
  const save = () => { const now = Date.now(); ctx.act.saveEntry({ id: edit ? edit.id : newId(), type: 'tax', owner: ctx.me, by: ctx.me, at: edit ? edit.at : now, upd: now, shop: d.shop.trim(), amount: num(d.amount), currency: 'JPY', method: d.method, note: d.note.trim(), st: d.st, date: d.date || today(), ...(d.img ? { img: d.img } : {}), ...(d.img2 ? { img2: d.img2 } : {}) }, edit); ctx.toast('已經儲存了！', STK.wallet, 'tax'); back(); };
  return html`<${Sheet} title=${edit ? '免稅收據' : '存一張免稅收據'} modal guard=${!edit && !!(d.img || d.img2 || d.shop.trim() || num(d.amount) || d.note.trim())} onClose=${back} full left="返回"
    right=${edit && html`<button style="color:var(--minus)" onClick=${() => ctx.confirm({ text: '確定刪除這張免稅收據的紀錄？', ok: '刪除', img: STK.gasp, onOk: () => { ctx.act.removeEntry(edit); back(); } })}>刪除</button>`}
    footer=${html`<div class=${'hint' + (err ? '' : ' ok')}>${err || '只有你自己看得到。照片是備份，正本收據要留著'}</div><button class="btn" disabled=${!!err} onClick=${save}>${edit ? '儲存' : '存起來'}</button>`}>
    <div class="lbl">收據照片</div><${PhotoField} ctx=${ctx} value=${d.img} onChange=${v => set({ img: v })} onBusy=${setBusy} label="拍收據" />
    <div class="lbl">退款登記畫面／QR code<small>店家有給的話</small></div><${PhotoField} ctx=${ctx} value=${d.img2} onChange=${v => set({ img2: v })} onBusy=${setBusy} label="拍登記畫面或 QR code" />
    <div class="lbl">店名</div><input class="fld" placeholder="例如：唐吉訶德 道頓堀店" maxlength="60" value=${d.shop} onInput=${e => set({ shop: e.target.value })} />
    <div class="lbl">含稅金額<small>用來估可以退多少</small></div><${AmountBox} cur="JPY" setCur=${() => {}} value=${d.amount} onInput=${v => set({ amount: v })} noSwitch />
    <div class="lbl">退款退到哪</div><div class="seg">${['信用卡', '機場領現金', '其他'].map(n => html`<button type="button" key=${n} class=${d.method === n ? 'on' : ''} onClick=${() => set({ method: n })}>${n}</button>`)}</div>
    <div class="lbl">進度</div><div class="seg">${TAX_ST.map((n, i) => html`<button type="button" key=${n} class=${d.st === i ? 'on' : ''} onClick=${() => set({ st: i })}>${n}</button>`)}</div>
    <div class="two"><div><div class="lbl">購買日期</div><input class="fld" type="date" value=${d.date} onInput=${e => set({ date: e.target.value })} /></div>
      <div><div class="lbl">備註</div><input class="fld" placeholder="買了什麼、放哪個包" maxlength="80" value=${d.note} onInput=${e => set({ note: e.target.value })} /></div></div>
  <//>`;
}

// ───────── 自動備份（存在這支手機，每天一份）─────────
function SnapSheet({ ctx, onClose }) {
  const [list, setList] = useState(null);
  useEffect(() => { ctx.store.snaps().then(setList); }, []);
  return html`<${Sheet} title="自動備份" onClose=${onClose} full>
    <div class="note">每天打開時，這支手機會自動留一份當天的帳本，保留最近 6 天。萬一帳被誤刪或改亂了，下載那一天的檔案交給柯騰還原。</div>
    <div class="sec">${list == null ? html`<div class="card sm ink2">讀取中…</div>` : !list.length ? html`<div class="card row"><img src=${STK.sleep} alt="" style="width:72px" /><div class="sm ink2">還沒有備份。有帳之後，明天打開就會看到第一份。</div></div>`
      : html`<div class="list">${list.map(s => html`<button class="item" key=${s.day} onClick=${() => ctx.act.downloadJSON({ snapshotOf: s.day, savedAt: new Date(s.at).toISOString(), ...s.data }, `還錢帳本-備份-${s.day}.json`)}><div class="ico c-stay"><${Ico} n="cloud" /></div><div class="grow"><div class="t">${dayLabel(s.day).md} ${dayLabel(s.day).w}</div><div class="s">${s.n} 筆紀錄 · ${new Date(s.at).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })} 存的</div></div><span class="link">下載</span></button>`)}</div>`}</div>
  <//>`;
}

// ───────── 單筆明細：誰付、誰要給誰、確認與異議 ─────────
function DetailSheet({ ctx, id, onClose }) {
  const e = ctx.all.find(x => x.id === id);
  const [txt, setTxt] = useState(''), [reply, setReply] = useState({}), [ask, setAsk] = useState(false);
  if (!e) return null;
  const me = ctx.me, m = meta(e), fx = effects(e, RATE), mine = e.by === me, cur = e.currency, total = entryAmount(e);
  const disputes = Object.entries(e.disputes || {}).sort((a, b) => a[1].at - b[1].at);
  const pm = payMap(e), ps = payersOf(e), owes = owesOf(e);
  const shareIds = ordered(Object.keys(e.shares), ps[0]);
  const editKind = e.type === 'fundIn' ? 'fundIn' : e.type === 'transfer' ? 'transfer' : e.fund ? 'fundOut' : 'add';
  const cl = claimsOf(e), keeper = ctx.keeper;
  const inv = [...involved(e)].filter(x => x !== e.by), ackedBy = inv.filter(x => acked(e, x));
  const boxRef = useRef(null), line = myLine(e, me), hot = disputes.some(x => x[1].status === 'open');
  useEffect(() => { if (ask && boxRef.current) { boxRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' }); const ta = boxRef.current.querySelector('textarea'); ta && ta.focus({ preventScroll: true }); } }, [ask]);
  const iNeed = needAck(e, me), canSay = !mine && !e.deleted;
  const paidOrig = pid => Object.keys(pm || {}).filter(x => pm[x] === pid).reduce((a, x) => a + e.shares[x], 0);
  const dispBlock = html`${[0].map(() => html`
    ${(disputes.length > 0 || canSay) && html`<div class="sec-h" style="margin-top:16px"><h2>異議與討論</h2><span class="sm mute">${disputes.length ? `${disputes.length} 則` : ''}</span></div>`}
    ${disputes.map(([did, dp]) => html`<div class=${'dsp' + (dp.status === 'open' ? '' : ' done')} key=${did}>
      <div class="row"><${Who} id=${dp.by} /><span class="mute xs">${clock(dp.at)}</span><span class=${'tag ' + (dp.status === 'accepted' ? 'ok' : dp.status === 'rejected' ? 'no' : '')} style="margin-left:auto">${dp.status === 'open' ? '等待回覆' : dp.status === 'accepted' ? '已接受' : '維持原樣'}</span></div>
      <p class="q">${dp.text}</p>
      ${dp.reply && html`<p class="sm ink2">↳ ${nameOf(e.by)}：${dp.reply}</p>`}
      ${dp.status === 'open' && mine && !e.deleted && html`<input class="fld" style="height:42px;margin:6px 0 8px" placeholder="回覆一句（可不填）" value=${reply[did] || ''} onInput=${ev => setReply({ ...reply, [did]: ev.target.value })} />
        <div class="two"><button class="btn ghost sm2" onClick=${() => ctx.act.resolve(e, did, 'rejected', reply[did])}>維持原樣</button><button class="btn sm2" onClick=${() => { ctx.act.resolve(e, did, 'accepted', reply[did]); ctx.open({ k: editKind, edit: e }); }}>接受並修改</button></div>`}
    </div>`)}
    ${canSay && (ask || !iNeed) && html`<div class="card" style="margin-top:8px" ref=${boxRef}><textarea class="fld" rows="2" placeholder="哪裡怪怪的？例如：我那天沒吃、金額應該是 ¥5,200、漏了我" value=${txt} onInput=${ev => setTxt(ev.target.value)}></textarea>
      <button class="btn warm sm2" style="width:100%;margin-top:8px" disabled=${!txt.trim()} onClick=${() => { ctx.act.dispute(e, txt.trim()); setTxt(''); setAsk(false); }}>送出異議</button>
      <p class="xs mute" style="margin-top:6px;text-align:center">會通知 ${nameOf(e.by)}，由記錄人決定是否修改</p></div>`}
`)}`;
  return html`<${Sheet} title="這一筆" onClose=${onClose} full
    footer=${e.deleted ? html`<div class="hint">這一筆已經刪除</div>`
      : mine ? html`<div class="two"><button class="btn danger" onClick=${() => ctx.confirm({ text: `確定刪除「${m.title}」？\n刪除會留在活動紀錄裡。`, ok: '刪除', img: STK.gasp, onOk: () => { ctx.act.removeEntry(e); onClose(); } })}>刪除</button><button class="btn" disabled=${!!e.settle} onClick=${() => ctx.open({ k: editKind, edit: e })}>${e.settle ? '清算付款不能改' : '修改'}</button></div>`
      : iNeed ? html`<div class="two"><button class="btn ghost" onClick=${() => setAsk(true)}>有異議</button><button class="btn" onClick=${() => { ctx.act.ack(e); onClose(); }}>✓ 知道了</button></div>`
      : html`<div class="hint ok">${acked(e, me) ? '你已經確認過這筆 ✓' : `這筆由 ${nameOf(e.by)} 記錄`}${canSay ? '　覺得不對可以在下方提出異議' : ''}</div>`}>
    <div class="dhead"><div class=${'ico ' + m.cls}><${Ico} n=${m.ic} /></div><h3>${m.title}${e.deleted && html`<span class="tag no">已刪除</span>`}</h3>
      <div class="big">${disp(total, cur)}</div><div class="sm ink2">≈ ${dispAlt(total, cur)}　·　${dayLabel(e.date).md} ${dayLabel(e.date).w}${e.note ? `　·　${e.note}` : ''}${cur === 'TWD' ? `　·　以台幣 NT$${fmt(total)} 輸入` : ''}</div>
      ${line && !e.deleted && html`<div class="myline">${line}</div>`}</div>
    ${hot && dispBlock}
    ${e.img && html`<${PhotoView} ctx=${ctx} id=${e.img} />`}
    ${e.treat && html`<div class="treatban"><img src=${STK.heart} alt="" /><span>${nameOf(e.payer)} 請客！大家記得說謝謝 ♡</span></div>`}

    ${e.type === 'expense' && html`<div class="sec-h"><h2>${e.fund ? '① 誰先墊的' : '① 誰付的錢'}</h2>${e.method && html`<span class="tag">${METHOD[e.method]}</span>`}</div>
      <div class="card">${e.fund ? Object.keys(cl).map(cid => html`<div class="srow" key=${cid}><${Av} id=${cid} /><div class="grow">${nameOf(cid)} 先墊<div class="xs ink2">${e.reimb[cid] ? `已向 ${nameOf(e.reimb[cid])} 領回公費` : `還沒領，找${keeper ? ' ' + nameOf(keeper) + ' ' : '管理人'}拿`}</div></div><b>${money(fx.paidC[cid] || 0, CUR)}</b>
            ${!e.deleted && (e.reimb[cid] ? html`<span class="tag ok">已發款</span>` : html`<button class="btn sm2" onClick=${() => ctx.confirm({ text: `公費管理人已經把 ${money(fx.paidC[cid] || 0, CUR)} 交給 ${nameOf(cid)} 了嗎？`, ok: '已發款', img: STK.coin, onOk: () => ctx.act.reimburse(e, cid, fx.paidC[cid] || 0) })}>已發款</button>`)}</div>`)
        : ps.map(pid => { const cov = Object.keys(pm).filter(x => pm[x] === pid && x !== pid); return html`<div class="srow" key=${pid}><${Av} id=${pid} /><div class="grow">${nameOf(pid)}
            <div class="xs mute">${e.treat ? `請 ${e.people.length} 人` : cov.length ? `含幫 ${cov.length <= 4 ? cov.map(nameOf).join('、') : cov.length + ' 人'} 先出` : '付自己的份'}</div></div><b>${e.treat ? disp(total, cur) : money(fx.paidC[pid] || 0, CUR)}</b></div>`; })}</div>
      <div class="sec-h" style="margin-top:16px"><h2>${e.fund ? '② 錢怎麼算' : '② 所以誰要給誰'}</h2></div>
      <div class="result">${e.treat ? html`<p>請客，沒有人需要給錢。</p>` : e.fund ? html`<p>這筆由公費出：有份的人從自己的公費扣，不會有人互相欠錢。先墊的人找管理人領回。</p>`
        : owes.length ? owes.map(([to, list]) => html`<div class="owe" key=${to}>${list.map(([fid, amt]) => html`<div class=${'oweline' + (fid === me || to === me ? ' me' : '')} key=${fid}><${Av} id=${fid} size=${24} /><span>${nameOf(fid)}</span><span class="arr">給</span><${Av} id=${to} size=${24} /><span class="grow">${nameOf(to)}</span><b class="num">${money(fx.sharesC[fid] || 0, CUR)}</b></div>`)}</div>`)
        : html`<p>每個人都付了自己的份，沒有人欠錢。</p>`}</div>`}
    ${e.type === 'fundIn' && html`<div class="card"><div class="kv"><span class="k">公費管理人</span><${Who} id=${e.collector} /></div><div class="kv"><span class="k">每人</span><b class="num">${disp(e.each || Object.values(e.shares)[0] || 0, cur)}</b></div></div>
      <div class="sec-h" style="margin-top:16px"><h2>誰繳了<span class="en">${Object.keys(e.shares).length} / ${(e.expect.length || Object.keys(e.shares).length)} 人</span></h2>${!e.deleted && e.expect.some(x => !e.shares[x]) && html`<button class="link" onClick=${() => ctx.confirm({ text: '全部的人都已經把公費交給管理人了嗎？', ok: '全部已繳', img: STK.coin, onOk: () => ctx.act.markPaid(e, e.expect.filter(x => !e.shares[x]), true) })}>全部已繳</button>`}</div>
      <div class="box"><div class="pgrid">${ordered([...new Set([...e.expect, ...Object.keys(e.shares)])]).map(pid => html`<button type="button" key=${pid} class=${'pp' + (e.shares[pid] ? ' on' : '')} disabled=${e.deleted} onClick=${() => (e.shares[pid] ? ctx.confirm({ text: `要取消 ${nameOf(pid)} 的「已繳」嗎？`, ok: '取消已繳', img: STK.gasp, onOk: () => ctx.act.markPaid(e, [pid], false) }) : ctx.act.markPaid(e, [pid], true))}><${Av} id=${pid} />${e.shares[pid] && html`<i class="ck">✓</i>`}<span class="ell">${nameOf(pid)}</span><em>${e.shares[pid] ? '已繳' : '未繳'}</em></button>`)}</div>
        <p class="xs ink2" style="margin:8px 2px 0">收到誰的錢，就點他的頭像打勾；點錯再點一次取消。</p></div>`}
    ${e.type === 'transfer' && html`<div class="card"><div class="kv"><span class="k">誰把錢給誰</span><span class="row" style="gap:6px"><${Who} id=${e.from} /> → <${Who} id=${e.to} /></span></div></div>`}

    ${e.type === 'expense' && e.treat && html`<div class="sec-h" style="margin-top:16px"><h2>被請的人</h2></div><div class="card"><div class="row wrap" style="gap:8px 12px">${e.people.map(pid => html`<${Who} id=${pid} key=${pid} />`)}</div></div>`}
    ${e.type === 'expense' && !e.treat && html`<div class="sec-h" style="margin-top:16px"><h2>${e.fund ? '③ 從誰的公費扣' : '③ 每個人的份'}</h2><span class="sm mute">${shareIds.length} 人</span></div>
      <div class="card">${shareIds.map(sid => html`<div class="srow" key=${sid}><${Av} id=${sid} /><span class="grow">${nameOf(sid)}${sid === me ? html`<span class="tag ok">我</span>` : ''}${acked(e, sid) ? html`<span class="tag ok">✓ 已確認</span>` : ''}</span>
        <div><b>${money(fx.sharesC[sid] || 0, CUR)}</b><small>≈ ${money(fx.sharesC[sid] || 0, other(CUR))}</small></div></div>`)}</div>`}
    ${e.items.length > 0 && html`<div class="sec-h" style="margin-top:16px"><h2>逐項明細</h2><span class="sm mute">${e.tax ? `外加 ${e.tax}% 稅` : '已含稅'}</span></div>
      <div class="card">${e.items.map((it, i) => html`<div class="kv" key=${i}><span class="grow ell">${it.name}</span><${Avs} ids=${it.who} max=${4} /><b class="num">${disp(it.price, cur)}</b></div>`)}</div>`}

    <div class="card" style="margin-top:16px"><div class="kv"><span class="k">記錄人</span><span class="who"><${Av} id=${e.by} />${nameOf(e.by)}<span class="mute xs">　${clock(e.at)}${e.upd > e.at + 5000 ? '（改過）' : ''}</span></span></div>
      ${inv.length > 0 && html`<div class="kv"><span class="k">誰看過了</span><span class="sm">${ackedBy.length} / ${inv.length} 人看過，沒提異議就算同意${ackedBy.length < inv.length ? html`<span class="xs ink2">　還沒：${inv.filter(x => !acked(e, x)).slice(0, 4).map(nameOf).join('、')}${inv.length - ackedBy.length > 4 ? '…' : ''}</span>` : ' ✓'}</span></div>`}</div>

    ${!hot && dispBlock}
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
  const low = (() => { const a = IDS.map(id => [id, S.spent[id]]).filter(x => x[1] > 0).sort((x, y) => x[1] - y[1]); return a.length > 1 ? a[0] : null; })();
  const catTop = c => top(Object.fromEntries(IDS.map(id => [id, S.spentByCat[id][c] || 0])));
  const debtor = (() => { const a = IDS.map(id => [id, -(S.balance[id] + Math.max(0, S.fundHeld[id]))]).sort((x, y) => y[1] - x[1])[0]; return a && a[1] >= 100 ? a : null; })();
  const A = [
    ['coin', '行動提款機', '先墊最多錢', top(S.paid), v => money(v, cur)],
    ['treat', '請客大戶', '請客金額最高', top(S.treat), v => money(v, cur)],
    ['food', '吃貨之王', '餐飲花最多', catTop('food'), v => money(v, cur)],
    ['shop', '購物魔人', '購物花最多', catTop('shop'), v => money(v, cur)],
    ['guide', '記帳小天使', '記最多筆帳', top(S.recorded), v => `${v} 筆`],
    ['flag', '糾察隊長', '提出最多異議', top(S.disputes), v => `${v} 次`],
    ['other', '省錢仙人', '總花費最少', low, v => money(v, cur)],
    ['fund', '你還願意還錢嗎？', '目前欠最多', debtor, v => money(v, cur)],
  ].filter(a => a[3]);
  const held = ctx.final ? 0 : Math.max(0, S.fundHeld[me]), b = ctx.final ? ctx.plan.filter(t => !t.paid).reduce((a, t) => a + (t.to === me ? t.amount : t.from === me ? -t.amount : 0), 0) * 100 : S.balance[me] + held, even = Math.abs(b) < 100;
  const conf = useMemo(() => Array.from({ length: 26 }, (_, i) => ({ l: (i * 37) % 100, d: (i % 9) * 0.12, c: ['#F7C56B', '#E6D7BA', '#9DB4D3', '#F6BFC6', '#BFDDB0'][i % 5] })), []);
  return html`<${Sheet} title="大清算" onClose=${onClose} full>
    <div class="report"><div class="confetti">${conf.map((c, i) => html`<i key=${i} style=${`left:${c.l}%;background:${c.c};animation-delay:${c.d}s`}></i>`)}</div>
      <img class="m" src=${even ? STK.cheer : b > 0 ? STK.bag : STK.fly} alt="" />
      <div class="ttl">${nameOf(me)} 的傲人成績</div>
      <div class="big">${money(S.spent[me] + S.personal[me], cur)}</div>
      <div class="sm ink2">這趟總共花了（團體分攤 ${money(S.spent[me], cur)}${S.personal[me] ? `＋個人 ${money(S.personal[me], cur)}` : ''}）</div>
      <div class="row wrap" style="justify-content:center;margin-top:10px;gap:6px"><span class="chip">先墊 ${money(S.paid[me], cur)}</span>${S.treat[me] > 0 && html`<span class="chip">請客 ${money(S.treat[me], cur)}</span>`}
        <span class="chip" style=${even ? '' : `color:var(--${b > 0 ? 'plus' : 'minus'})`}>${even ? '已經打平' : b > 0 ? `等著收 ${money(b, cur)}` : `該還 ${money(-b, cur)}`}</span>${held >= 100 && html`<span class="chip">手上公費 ${money(held, cur)} 要退給大家</span>`}</div></div>
    <div class="sec"><div class="sec-h"><h2>頒獎典禮<span class="en">Awards</span></h2></div>
      ${A.length ? A.map((a, i) => html`<div class="award" key=${a[1]} style=${`animation-delay:${0.15 + i * 0.09}s`}><div class="em"><${Ico} n=${a[0]} /></div><div class="grow"><div class="ti">${a[1]}</div><div class="xs mute">${a[2]} · ${a[4](a[3][1])}</div></div><div style="text-align:center"><${Av} id=${a[3][0]} /><div class="xs">${nameOf(a[3][0])}</div></div></div>`)
        : html`<div class="empty"><img src=${STK.sleep} alt="" />還沒有帳可以算</div>`}</div>
    <div class="sec"><div class="sec-h"><h2>分帳花費排行<span class="en">不含個人花費</span></h2></div>
      <div class="card"><${Bars} rows=${IDS.map(id => [nameOf(id), S.spent[id]]).filter(x => x[1] > 0).sort((x, y) => y[1] - x[1])} cur=${cur} /></div></div>
    <button class="btn" style="margin-top:18px" onClick=${onClose}>看轉帳清單</button>
  <//>`;
}
const Bars = ({ rows, cur }) => { const mx = Math.max(1, ...rows.map(r => r[1])); return rows.length ? html`<div class="bars">${rows.map(r => html`<div class="b" key=${r[0]}><span class="ell">${r[0]}</span><span><i style=${`width:${Math.max(2, (r[1] / mx) * 100)}%`}></i></span><b>${money(r[1], cur)}</b></div>`)}</div>` : html`<p class="sm mute" style="text-align:center">還沒有資料</p>`; };

// ───────── 分頁：分帳（首頁）─────────
// 這筆帳對「我」來說是什麼意思（一句話）
function myLine(e, me) {
  const o = v => disp(v, e.currency), fx = effects(e, RATE), m$ = c => money(c || 0, CUR);
  if (e.type === 'fundIn') return e.shares[me] ? `你繳了 ${o(e.shares[me])} 公費，由 ${nameOf(e.collector)} 保管` : e.expect.includes(me) ? `要繳 ${o(e.each || 0)} 公費給 ${nameOf(e.collector)}` : e.collector === me ? `你保管這筆公費，已收 ${o(entryAmount(e))}` : '';
  if (e.type === 'transfer') return e.from === me ? `你給了 ${nameOf(e.to)} ${o(e.amount)}` : e.to === me ? `${nameOf(e.from)} 給了你 ${o(e.amount)}` : '';
  if (e.type !== 'expense') return '';
  if (e.treat) return e.payer === me ? `你請客 ${o(e.amount)}` : e.people.includes(me) ? `${nameOf(e.payer)} 請你，不用給錢` : '';
  const mine = e.shares[me] || 0, pm = payMap(e);
  if (e.fund) { const cl = claimsOf(e); if (cl[me]) return e.reimb[me] ? `你先墊的 ${m$(fx.paidC[me])} 已經領回公費` : `你先墊了 ${m$(fx.paidC[me])}，找公費管理人領回`; return mine ? `你的份 ${m$(fx.sharesC[me])} 從公費扣，不用另外給錢` : ''; }
  const cov = Object.keys(pm).filter(x => pm[x] === me && x !== me), back = cov.reduce((a, x) => a + (fx.sharesC[x] || 0), 0);
  if (mine && pm[me] !== me) return `你要給 ${nameOf(pm[me])} ${m$(fx.sharesC[me])}（${nameOf(pm[me])} 幫你先出）`;
  if (cov.length) return `你先付了，要跟 ${cov.length <= 3 ? cov.map(nameOf).join('、') : cov.length + ' 個人'} 收回 ${m$(back)}`;
  if (mine) return `你自己付了 ${m$(fx.sharesC[me])}，不欠誰`;
  return '';
}
function EntryRow({ e, ctx }) {
  const [okd, setOkd] = useState(false);
  const fresh = e.by === ctx.me && Date.now() - (e.upd || e.at) < 4000;
  const m = meta(e), n = openDisputes(e).length, me = ctx.me;
  const sub2 = e.type === 'expense' ? (e.treat ? (e.payer === me ? '我請客' : e.people.includes(me) ? '被請客' : '沒有我') : e.shares[me] ? `我的份 ${money(effects(e, RATE).sharesC[me] || 0, CUR)}` : '沒有我的份')
    : e.type === 'fundIn' ? (e.shares[me] ? `我繳 ${disp(e.shares[me], e.currency)}` : '') : '';
  if (needAck(e, me) || okd) return html`<div class=${'item ackrow' + (okd ? ' okd' : '')}><button class="rowmain" onClick=${() => ctx.open({ k: 'detail', id: e.id })}>
    <div class=${'ico ' + m.cls}><${Ico} n=${m.ic} /></div>
    <div class="grow"><div class="t ell">${m.title}${n > 0 && html`<span class="tag">異議 ${n}</span>`}</div><div class="s ell">${myLine(e, me) || m.sub}</div></div>
    <div class="amt"><b>${ctx.show(e)}</b><span>${sub2}</span></div></button><button class=${'btn sm2' + (okd ? ' done' : '')} aria-label=${'確認 ' + m.title} disabled=${okd} onClick=${() => { setOkd(true); buzz([10, 40, 16]); setTimeout(() => { ctx.act.ack(e); setOkd(false); }, 380); }}>${okd ? '✓' : '知道了'}</button></div>`;
  return html`<button class=${'item' + (fresh ? ' fresh' : '')} onClick=${() => ctx.open(e.type === 'personal' ? { k: 'personal', edit: e } : { k: 'detail', id: e.id })}>
    <div class=${'ico ' + m.cls}><${Ico} n=${m.ic} /></div>
    <div class="grow"><div class="t ell">${m.title}${n > 0 && html`<span class="tag">異議 ${n}</span>`}${needAck(e, me) && html`<span class="tag">新</span>`}</div><div class="s ell">${m.sub}${e.note ? ` · ${e.note}` : ''}${e.img ? ' · 有照片' : ''}</div></div>
    <div class="amt"><b>${ctx.show(e)}</b><span>${sub2}</span></div></button>`;
}
let INSTALL = null; if (typeof window !== 'undefined') window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL = e; });
function Home({ ctx }) {
  const UA = navigator.userAgent, inLine = /\bLine\//i.test(UA), isIOS = /iPhone|iPad|iPod/i.test(UA), inst = !!INSTALL;
  const [a2, setA2] = useState(() => { try { return !(window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) && !localStorage.getItem('hym:a2hs'); } catch { return false; } });
  const { S, me, cur, all } = ctx;
  const [q, setQ] = useState(''), [day, setDay] = useState(''), [sumOpen, setSumOpen] = useState('');
  const group = useMemo(() => all.filter(e => !e.deleted && isGroup(e)), [all]);
  const [mineOnly, setMineOnly] = useState(() => lsGet('hym:mine', '') === '1');
  const days = useMemo(() => [...new Set(group.map(e => e.date))].sort().reverse(), [group]);
  const list = useMemo(() => {
    const toks = q.trim().split(/\s+/).filter(Boolean);
    return group.filter(e => (!day || e.date === day) && (!mineOnly || e.by === me || involved(e).has(me)) && toks.every(t => {
      if (/^[@＠]/.test(t)) { const k = t.slice(1); const ids = P.filter(p => p.name.includes(k)).map(p => p.id); const inv = involved(e); inv.add(e.by); return !k || ids.some(id => inv.has(id)); }
      const m = meta(e); return [m.title, m.sub, e.note, (CAT[e.cat] || {}).name, ...e.items.map(i => i.name)].join(' ').toLowerCase().includes(t.toLowerCase());
    })).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.at - a.at));
  }, [group, q, day, mineOnly]);
  const byDay = useMemo(() => { const m = new Map(); for (const e of list) { if (!m.has(e.date)) m.set(e.date, []); m.get(e.date).push(e); } return [...m]; }, [list]);
  const fin = ctx.final;
  // 旅途中：只看互相墊的錢（不含公費）；大清算後：看最終轉帳清單（不含公費）
  const pairs = useMemo(() => pairsOf(group, me, RATE), [group, me]);
  const finalTx = fin ? ctx.plan.filter(t => !t.paid && (t.from === me || t.to === me)) : [];
  const lines = fin ? finalTx.map(t => (t.from === me ? [t.to, -t.amount * 100] : [t.from, t.amount * 100])) : Object.entries(pairs).filter(x => Math.abs(x[1]) >= 100);
  const give = lines.filter(x => x[1] < 0).sort((a, b) => a[1] - b[1]), get = lines.filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
  const net = lines.reduce((a, x) => a + x[1], 0), even = Math.abs(net) < 100, held = Math.max(0, S.fundHeld[me]), fundLeft = S.fundPaid[me] - S.fundUsed[me];
  const todo = group.filter(e => e.by === me && openDisputes(e).length), need = group.filter(e => needAck(e, me)).sort((a, b) => b.at - a.at);
  const daySum = es => {
    const paid = {}, spent = {}; let tot = 0; const mine = {};
    for (const e of es) { for (const d of debts(e, RATE)) { if (e.type !== 'expense') continue; if (d.to === me) mine[d.from] = (mine[d.from] || 0) + d.cents; else if (d.from === me) mine[d.to] = (mine[d.to] || 0) - d.cents; }
      if (e.type !== 'expense') continue; const fx = effects(e, RATE); tot += fx.total; if (e.fund) paid.fund = (paid.fund || 0) + fx.total; else for (const id in fx.paidC) paid[id] = (paid[id] || 0) + fx.paidC[id]; for (const id in fx.sharesC) spent[id] = (spent[id] || 0) + fx.sharesC[id]; }
    return { tot, paid: Object.entries(paid).sort((a, b) => b[1] - a[1]), spent, mine: Object.entries(mine).filter(x => Math.abs(x[1]) >= 100) };
  };
  const PairLine = ([id, v]) => html`<button class="pline" key=${id} onClick=${() => (fin ? ctx.go('settle') : ctx.open({ k: 'pair', id }))}><${Av} id=${id} size=${28} /><span class="grow ell">${nameOf(id)}</span><b class=${'num ' + (v > 0 ? 'plus' : 'minus')}>${money(Math.abs(v), cur)}</b></button>`;
  const warn = ctx.store.cloud && (ctx.store.status !== 'online' || ctx.store.stuck);
  const [showAll, setShowAll] = useState(false);
  const isKeeper = ctx.keeper === me;
  const myUnpaid = group.filter(e => e.type === 'fundIn' && e.expect.includes(me) && !e.shares[me]);
  const kUnpaid = isKeeper ? group.filter(e => e.type === 'fundIn').reduce((a, e) => a + e.expect.filter(id => !e.shares[id]).length, 0) : 0;
  const kPending = isKeeper ? group.filter(e => e.type === 'expense' && e.fund).reduce((a, e) => a + Object.keys(effects(e, RATE).dueC).length, 0) : 0;
  const drafts = all.filter(e => e.type === 'draft' && !e.deleted).sort((a, b) => b.at - a.at);
  const tdy = today(), shown = showAll || q || day ? byDay : byDay.filter(x => x[0] === tdy), older = group.filter(e => e.date !== tdy).length;
  const alerts = [];
  if (todo.length) alerts.push({ tone: 'warn', title: `你記的帳有 ${todo.length} 筆被提出異議`, sub: '點這裡回覆，看要不要修改', go: () => ctx.open({ k: 'detail', id: todo[0].id }) });
  if (need.length) alerts.push({ tone: '', title: `${need.length} 筆新的帳跟你有關`, sub: need.length === 1 ? `${meta(need[0]).title}：${myLine(need[0], me) || '看一眼就好'}` : '看一眼就好，沒按異議就算同意', go: () => ctx.open({ k: 'detail', id: need[0].id }),
    action: html`<button class="btn sm2" onClick=${() => (need.length === 1 ? ctx.act.ack(need[0]) : ctx.confirm({ text: `${need.length} 筆都看過了嗎？\n有錯的請點進去按「有異議」。`, ok: '都看過了', img: STK.read, onOk: () => ctx.act.ackAll(need) }))}>${need.length === 1 ? '知道了' : '都知道了'}</button>` });
  if (!fin && S.fundDue[me] >= 100) alerts.push({ tone: 'good', title: `公費要給你 ${money(S.fundDue[me], cur)}`, sub: `找 ${ctx.keeper && ctx.keeper !== me ? nameOf(ctx.keeper) : '公費管理人'} 領`, go: () => ctx.go('fund') });
  if (myUnpaid.length) alerts.push({ tone: '', title: `你還沒繳公費 ${disp(myUnpaid.reduce((a, e) => a + (e.each || 0), 0), myUnpaid[0].currency)}`, sub: `交給 ${nameOf(myUnpaid[0].collector)}，他收到會幫你打勾`, go: () => ctx.open({ k: 'detail', id: myUnpaid[0].id }) });
  if (isKeeper && (kUnpaid > 0 || kPending > 0)) alerts.push({ tone: '', title: '你是公費管理人', sub: [kPending ? `${kPending} 筆請款等你發款` : '', kUnpaid ? `${kUnpaid} 人次還沒繳` : ''].filter(Boolean).join('　·　'), go: () => ctx.go('fund') });
  if (fin) alerts.push({ tone: 'good', title: '大清算進行中', sub: '上面是你最後要轉的帳（公費另外算）', go: () => ctx.go('settle') });
  const Alert = ({ img, tone, title, sub, onClick, action }) => html`<div class=${'alert ' + (tone || '')}><button class="row grow" style="text-align:left;min-width:0" onClick=${onClick}><img src=${img} alt="" /><div class="grow"><b>${title}</b>${sub && html`<span>${sub}</span>`}</div></button>${action || html`<span class="chev">›</span>`}</div>`;
  const Quick = ({ img, cls, title, sub, onClick }) => html`<button class=${'quick ' + cls} onClick=${onClick}><img src=${img} alt="" /><b>${title}</b><span>${sub}</span></button>`;
  return html`<div class="page">
    ${!ctx.store.cloud && html`<div class="banner">單機試用中：資料只存在這支手機。</div>`}
    ${ctx.store.blobPending > 0 && html`<div class="banner">有 ${ctx.store.blobPending} 張照片先存在手機，有網路後會自動上傳。</div>`}
    ${warn && html`<div class="banner">${ctx.store.error ? `${ctx.store.error}，${ctx.store.pending} 筆還沒送出，請截圖告訴柯騰` : ctx.store.status === 'connecting' ? '連線中…' : ctx.store.pending ? `網路不穩，有 ${ctx.store.pending} 筆等連上線後自動送出` : '目前離線，先照常記，連上線會自動同步'}</div>`}

    ${a2 && html`<div class="card a2">
      <div class="row"><img src=${STK.go} alt="" /><div class="grow"><b>${inLine ? '先用瀏覽器打開，之後才找得到' : '加到主畫面，下次一點就開'}</b>
        <span>${inLine ? '現在是在 LINE 裡面開的，關掉就要回聊天室翻連結。' : isIOS ? '點下方（或上方）的「分享」圖示 → 往下找「加入主畫面」。' : inst ? '按右邊的按鈕就會裝到桌面。' : '點右上角 ⋮ → 「加到主畫面」或「安裝應用程式」。'}${inLine ? '打開後要再輸入一次密碼和名字。' : ''}</span></div></div>
      <div class="row" style="gap:8px;margin-top:10px;justify-content:flex-end"><button class="mini" onClick=${() => { try { localStorage.setItem('hym:a2hs', '1'); } catch { /* ignore */ } setA2(false); }}>不用了</button>
        ${inLine ? html`<a class="btn sm2" style="width:auto;padding:0 16px;text-decoration:none;color:#fff;display:inline-flex;align-items:center" href=${location.origin + location.pathname + '?openExternalBrowser=1'}>用 Safari／Chrome 開啟</a>` : inst ? html`<button class="btn sm2" style="width:auto;padding:0 16px" onClick=${() => { INSTALL.prompt(); INSTALL = null; setA2(false); }}>安裝</button>` : ''}</div></div>`}
    ${/* ① 我的狀態 */ ''}
    <div class="hero"><div class="arch" dangerouslySetInnerHTML=${{ __html: ARCH }}></div><img class="masc" src=${even ? STK.coin : net > 0 ? STK.bag : STK.wallet} alt="" />
      <button class="txt" style="display:block;text-align:left" onClick=${() => ctx.go('settle')}><div class="hello">${nameOf(me)}，${fin ? '最後要轉的帳' : '你跟大家互相墊的錢'}</div>
        <div class="state">${even ? (fin ? '你已經全部結清' : '目前誰也不欠誰') : net > 0 ? '合計要收回' : '合計要給出'}</div>
        <div class="big" style=${even ? '' : `color:var(--${net > 0 ? 'plus' : 'minus'})`}><${Num} c=${even ? 0 : Math.abs(net)} cur=${cur} /></div>
        ${!even && html`<div class="xs ink2">≈ ${money(Math.abs(net), other(cur))}</div>`}</button>
      ${(give.length > 0 || get.length > 0) && html`<div class="hp">${[...give.slice(0, 2), ...get.slice(0, 2)].map(([id, v]) => html`<button class="hpi" key=${id} onClick=${() => (fin ? ctx.go('settle') : ctx.open({ k: 'pair', id }))}><${Av} id=${id} size=${22} />${v > 0 ? '收' : '給'} ${nameOf(id)} <b class=${v > 0 ? 'plus' : 'minus'}>${money(Math.abs(v), cur)}</b></button>`)}${give.length + get.length > 4 ? html`<button class="hpi" style="padding-left:10px" onClick=${() => ctx.go('settle')}>看全部 ${give.length + get.length} 人 ›</button>` : ''}</div>`}</div>

    ${/* ② 需要我處理的事：合成一張卡，有才出現 */ ''}
    ${alerts.length > 0 && html`<div class="card alerts">${alerts.map((a, i) => html`<div class="arow" key=${i}><button class="row grow" style="text-align:left;min-width:0" onClick=${a.go}><span class=${'adot ' + a.tone}></span><div class="grow"><b>${a.title}</b><span class="ell">${a.sub}</span></div></button>${a.action || html`<span class="chev">›</span>`}</div>`)}</div>`}

    ${/* ③ 想做什麼，一點就到 */ ''}
    <div class="card qgrid">${[['add', STK.calc, '多人分帳'], ['owe', STK.peek, '代墊'], ['personal', STK.shop, '個人花費'], ['transfer', STK.bag, '還錢・收錢'], ['fundOut', STK.piggy, '公費請款'], ['col', STK.chest, '犀牛圖鑑'], ['shops', STK.rich, '優惠券'], ['tax', STK.wallet, '退稅收據']].map(([k, img, t]) => html`<button class="qi" key=${k} onClick=${() => (k === 'me' ? ctx.go('me') : ctx.open({ k }))}><span class="qim"><img src=${img} alt="" /></span><span>${t}</span></button>`)}</div>
    <button class="card simbtn" onClick=${() => (ctx.final ? ctx.go('settle') : ctx.open({ k: 'sim' }))}><img src=${STK.calc} alt="" /><div class="grow"><b>${ctx.final ? '大清算清單' : '模擬大清算'}</b><span>${ctx.final ? '已經定案，看誰要給誰多少' : '現在全部加總，誰要給誰多少錢'}</span></div><span class="chev">›</span></button>
    <button class="card simbtn rm" onClick=${() => ctx.open({ k: 'remind' })}><img src=${STK.look} alt="" /><div class="grow"><b>催款圖卡</b><span>做一張「你還願意還錢嗎？🥹」傳給他</span></div><span class="chev">›</span></button>

    ${drafts.length > 0 && html`<div class="sec"><div class="sec-h"><h2>還沒分的收據<span class="en">${drafts.length} 張</span></h2></div>
      <div class="hscroll drafts">${drafts.map(dr => html`<div class="draft" key=${dr.id}>${dr.img ? html`<${Photo} ctx=${ctx} id=${dr.img} />` : html`<div class="photo ph">沒有照片</div>`}
        <div class="dt ell">${dr.note || '還沒寫是什麼'}</div><div class="ds ell">${nameOf(dr.payer || dr.by)} 付${dr.amount ? ` · ${disp(dr.amount, 'JPY')}` : ''} · ${dayLabel(dr.date).md}</div>
        <div class="row" style="gap:6px;margin-top:8px"><button class="btn sm2 grow" onClick=${() => ctx.open({ k: 'add', preset: { img: dr.img, title: dr.note, amount: dr.amount, payer: dr.payer, date: dr.date, draftId: dr.id } })}>開始分</button>
          ${dr.by === me && html`<button class="mini" aria-label="刪除這張" onClick=${() => ctx.confirm({ text: '不分了，刪掉這張收據嗎？', ok: '刪除', img: STK.gasp, onOk: () => ctx.act.doneDraft(dr.id) })}>刪</button>`}</div></div>`)}</div></div>`}
    <button class="card spent" onClick=${() => ctx.go('me')}><img src=${STK.shop} alt="" /><div class="grow"><div class="sm ink2">這趟日本我已經花了</div>
      <div class="num sbig"><${Num} c=${S.spent[me] + S.personal[me]} cur=${cur} /><span class="xs ink2">　≈ ${money(S.spent[me] + S.personal[me], other(cur))}</span></div>
      <div class="xs ink2">團體分攤 ${money(S.spent[me], cur)}　·　個人 ${money(S.personal[me], cur)}</div>
      <div class="scheer">加油 👏 儘量買。難得來一次！</div></div><span class="chev">›</span></button>

    ${!fin && S.fundIn > 0 && html`<button class="card row fundline" onClick=${() => ctx.go('fund')}><span class="ico c-fund sm"><${Ico} n="fund" /></span><span class="grow sm">公費池還能用 <b class="num">${money(S.fundIn - S.fundOut, cur)}</b>${held >= 100 ? html`　·　我保管 <b class="num">${money(held, cur)}</b>` : fundLeft ? html`　·　我的份還有 <b class="num">${money(fundLeft, cur)}</b>` : ''}</span><span class="chev">›</span></button>`}

    ${!group.length && html`<div class="card how"><div class="serif" style="font-size:16px">三步驟，大家一起分帳</div>
      <ol><li><b>誰結帳，誰記一筆。</b>多人一起的按「多人分帳」，一對一的按「代墊」。</li><li><b>照著問：</b>買了什麼 → 誰有份 → 誰付錢。</li><li><b>其他人不用做事。</b>沒提異議就算同意，不對再按「有異議」。</li></ol>
      <button class="link" onClick=${() => ctx.open({ k: 'guide' })}>看完整說明</button></div>`}

    ${/* ④ 帳目：預設只看今天 */ ''}
    ${group.length > 0 && html`<div class="sec"><div class="sec-h"><h2>${showAll || q || day ? '全部的帳' : '今天的帳'}</h2><button class=${'chip' + (mineOnly ? ' on' : '')} style="margin-left:10px" aria-pressed=${mineOnly} onClick=${() => { lsSet('hym:mine', mineOnly ? '' : '1'); setMineOnly(!mineOnly); }}>只看我的</button><button class="link" style="margin-right:auto;margin-left:10px" onClick=${ctx.act.copySummary}>複製摘要</button>${(older > 0 || showAll) && html`<button class="link" onClick=${() => { setShowAll(!showAll); setQ(''); setDay(''); }}>${showAll ? '只看今天' : `看全部 ${group.length} 筆`}</button>`}</div>
      ${showAll && html`<div class="search" style="margin-top:0">${I.search}<input placeholder="搜尋店名、品項，或打 @名字" value=${q} onInput=${e => setQ(e.target.value)} enterkeyhint="search" />${q && html`<button class="mute" onClick=${() => setQ('')}>清除</button>`}</div>
        ${days.length > 1 && html`<div class="hscroll" style="margin-top:6px"><button class=${'daychip' + (!day ? ' on' : '')} onClick=${() => setDay('')}>全部</button>
          ${days.map(d => html`<button key=${d} class=${'daychip' + (day === d ? ' on' : '')} onClick=${() => setDay(day === d ? '' : d)}>${dayLabel(d).md} ${dayLabel(d).w}</button>`)}</div>`}`}
      ${!shown.length ? html`<div class="card row"><img src=${showAll ? STK.think : STK.sleep} alt="" style="width:76px" /><div class="sm ink2">${showAll ? '找不到符合的帳，換個關鍵字試試。' : mineOnly ? '今天沒有跟你有關的帳。' : '今天還沒有帳。誰先結帳，誰來記第一筆。'}</div></div>`
        : shown.map(([d, es]) => { const ds = sumOpen === d ? daySum(es) : null, tot = es.reduce((a, e) => a + (e.type === 'expense' ? effects(e, RATE).total : 0), 0);
        return html`<div key=${d}><div class="dayhead"><span class="d">${dayLabel(d).md}</span><span class="w">${dayLabel(d).w}${d === tdy ? ' · 今天' : ''}</span><span class="tot num">共 ${money(tot, cur)}</span><button class="daybtn" onClick=${() => setSumOpen(sumOpen === d ? '' : d)}>${sumOpen === d ? '收合' : '當日小計'}</button></div>
          ${ds && html`<div class="daysum"><div class="kv"><b class="serif">這天大家一共花了</b><b class="num">${money(ds.tot, cur)}</b></div><div class="kv"><span>其中我的份</span><b class="num">${money(ds.spent[me] || 0, cur)}</b></div>
            ${ds.mine.length > 0 && html`<div style="border-top:1px dashed var(--line);margin:6px 0 4px"></div><div class="xs ink2" style="margin-bottom:2px">這天的帳讓我…</div>
              ${ds.mine.map(([id, v]) => html`<div class="kv" key=${id}><span>${v > 0 ? `要跟 ${nameOf(id)} 收` : `要給 ${nameOf(id)}`}</span><b class=${'num ' + (v > 0 ? 'plus' : 'minus')}>${money(Math.abs(v), cur)}</b></div>`)}`}
            <details><summary>誰掏了多少錢、每個人該負擔多少</summary>
            ${ds.paid.map(([id, v]) => html`<div class="kv" key=${id}><span class="who"><${Av} id=${id} />${nameOf(id)} 付了</span><span class="num">${money(v, cur)}</span></div>`)}
            <div style="border-top:1px dashed var(--line);margin:6px 0 4px"></div>
            ${ordered(Object.keys(ds.spent)).map(id => html`<div class="kv" key=${id}><span class="who"><${Av} id=${id} />${nameOf(id)} 的份</span><span class="num">${money(ds.spent[id], cur)}</span></div>`)}</details></div>`}
          <div class="list">${es.map(e => html`<${EntryRow} e=${e} ctx=${ctx} key=${e.id} />`)}</div></div>`; })}</div>`}
  </div>`;
}

// ───────── 分頁：公費 ─────────
function FundTab({ ctx }) {
  const { S, cur, all, me } = ctx;
  const live = all.filter(e => !e.deleted && isGroup(e));
  const hist = live.filter(e => e.type === 'fundIn' || (e.type === 'expense' && e.fund)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.at - a.at));
  const left = S.fundIn - S.fundOut, cash = IDS.reduce((a, id) => a + S.fundHeld[id], 0), keepers = IDS.filter(id => S.fundHeld[id] >= 100), members = IDS.filter(id => S.fundPaid[id] || S.fundUsed[id]);
  const pending = []; for (const e of live) if (e.type === 'expense' && e.fund) { const fx = effects(e, RATE); for (const id of Object.keys(fx.dueC)) pending.push({ e, id, cents: fx.dueC[id] }); }
  const unpaid = live.filter(e => e.type === 'fundIn').flatMap(e => e.expect.filter(id => !e.shares[id]).map(id => ({ e, id })));
  const same = members.length > 1 && members.every(id => S.fundPaid[id] === S.fundPaid[members[0]] && S.fundUsed[id] === S.fundUsed[members[0]]);
  return html`<div class="page">
    <div class="card fundcard"><div class="fundhero"><img src=${STK.piggy} alt="" /><div><div class="sm ink2">公費池還能用</div><div class="big" style=${left < 0 ? 'color:var(--minus)' : ''}><${Num} c=${left} cur=${cur} /></div><div class="xs ink2">≈ ${money(left, other(cur))}${ctx.keeper ? `　·　${nameOf(ctx.keeper)} 保管` : ''}</div></div></div>
      <div class="stat3" style="margin-top:12px"><div><b>${money(S.fundIn, cur)}</b><span>已收進來</span></div><div><b>${money(S.fundOut, cur)}</b><span>已花掉</span></div><div><b>${money(cash, cur)}</b><span>管理人手上現金</span></div></div>
      ${ctx.final && html`<div class="note">大清算進行中：剩下的公費已經算進「結算」的最終轉帳清單。</div>`}
      <div class="two" style="margin-top:12px"><button class="btn ghost" onClick=${() => ctx.open({ k: 'fundIn' })}>發起收公費</button><button class="btn" onClick=${() => ctx.open({ k: 'fundOut' })}>公費支出・請款</button></div></div>

    ${!hist.length && html`<div class="card how"><div class="serif" style="font-size:16px;color:var(--navy)">公費怎麼用</div>
      <ol><li><b>發起收公費：</b>決定每人繳多少、交給誰保管，誰繳了就打勾。</li><li><b>全員的花費用公費：</b>門票、分搭計程車、一起煮飯。先墊錢的人來這裡「請款」。</li><li><b>找管理人領錢：</b>管理人把錢給他，按「已發款」。</li></ol></div>`}

    ${pending.length > 0 && html`<div class="sec"><div class="sec-h"><h2>等管理人發款<span class="en">${pending.length} 筆</span></h2></div>
      <div class="list">${pending.map(({ e, id, cents }) => html`<div class="item" key=${e.id + id}><${Av} id=${id} size=${40} /><button class="grow" style="text-align:left;min-width:0" onClick=${() => ctx.open({ k: 'detail', id: e.id })}><div class="t ell">${nameOf(id)} 先墊${id === me ? html`<span class="tag ok">我</span>` : ''}</div><div class="s ell">${meta(e).title} · ${dayLabel(e.date).md}</div></button>
        <div class="amt"><b>${money(cents, cur)}</b></div><button class="btn sm2" onClick=${() => ctx.confirm({ text: `公費管理人已經把 ${money(cents, 'JPY')}（≈ ${money(cents, 'TWD')}）交給 ${nameOf(id)} 了嗎？`, ok: '已發款', img: STK.coin, onOk: () => ctx.act.reimburse(e, id, cents) })}>已發款</button></div>`)}</div></div>`}

    ${unpaid.length > 0 && html`<div class="sec"><div class="sec-h"><h2>還沒繳公費<span class="en">${unpaid.length} 人次</span></h2></div>
      <div class="card"><div class="whogrid">${unpaid.slice(0, 24).map(({ e, id }) => html`<button class="who" key=${e.id + id} onClick=${() => ctx.open({ k: 'detail', id: e.id })}><${Av} id=${id} />${nameOf(id)}</button>`)}</div>
        <p class="xs ink2" style="margin-top:8px">收到錢之後，點進那次「收公費」幫他打勾。</p></div></div>`}

    <div class="sec"><div class="sec-h"><h2>收支紀錄<span class="en">History</span></h2></div>
      ${hist.length ? html`<div class="list">${hist.map(e => html`<${EntryRow} e=${e} ctx=${ctx} key=${e.id} />`)}</div>` : html`<div class="empty"><img src=${STK.look} alt="" /><b>還沒有公費紀錄</b>先按「發起收公費」</div>`}</div>
    ${members.length > 0 && html`<div class="sec"><div class="sec-h"><h2>每個人的公費<span class="en">Members</span></h2><span class="xs ink2">繳了 − 用掉 ＝ 剩下</span></div>
      ${same ? html`<div class="card"><div class="kv"><span>${members.length} 人都一樣</span><span class="xs ink2" style="margin-left:auto">${money(S.fundPaid[members[0]], cur)} − ${money(S.fundUsed[members[0]], cur)}</span><b class="num plus" style="min-width:84px;text-align:right">${money(S.fundPaid[members[0]] - S.fundUsed[members[0]], cur)}</b></div></div>`
        : html`<div class="card">${members.map(id => { const v = S.fundPaid[id] - S.fundUsed[id]; return html`<div class="kv" key=${id}><${Who} id=${id} /><span class="xs ink2" style="margin-left:auto">${money(S.fundPaid[id], cur)} − ${money(S.fundUsed[id], cur)}</span><b class=${'num ' + (v < 0 ? 'minus' : 'plus')} style="min-width:84px;text-align:right">${money(v, cur)}</b></div>`; })}</div>`}
      <p class="xs ink2" style="margin:6px 4px 0">公費是大家的錢，另外算，不會放進大清算的轉帳清單。</p></div>`}
  </div>`;
}

// ───────── 我跟某個人之間的帳 ─────────
function PairSheet({ ctx, id, onClose }) {
  const { me, cur, all } = ctx;
  const rows = all.filter(e => !e.deleted).map(e => [e, debts(e, RATE).reduce((a, d) => a + (d.to === me && d.from === id ? d.cents : d.from === me && d.to === id ? -d.cents : 0), 0)]).filter(x => x[1]).sort((a, b) => (a[0].date < b[0].date ? 1 : a[0].date > b[0].date ? -1 : b[0].at - a[0].at));
  const net = rows.reduce((a, x) => a + x[1], 0), even = Math.abs(net) < 100;
  return html`<${Sheet} title=${`我和 ${nameOf(id)}`} onClose=${onClose} full
    footer=${!even && !ctx.final && html`${net > 0 && html`<button class="btn ghost" style="margin-bottom:8px" onClick=${() => ctx.act.copyText([`【${CONFIG.appName}】${nameOf(id)}，你還欠我 ¥${fmt(net / 100)}（≈ NT$${fmt(net / 100 * RATE)}）`, ...rows.filter(x => x[0].type !== 'transfer').slice(0, 8).map(([e, v]) => `・${dayLabel(e.date).md} ${meta(e).title} ${v > 0 ? '' : '−'}¥${fmt(Math.abs(v) / 100)}`), `明細 → ${location.origin + location.pathname}`].join('\n'), '提醒訊息複製好了，貼給他')}>複製提醒訊息給 ${nameOf(id)}</button>`}
      <button class="btn" onClick=${() => ctx.open({ k: 'transfer', preset: net > 0 ? { from: id, to: me, amount: Math.round(net / 100) } : { from: me, to: id, amount: Math.round(-net / 100) } })}>${net > 0 ? `${nameOf(id)} 還我了，登記一下` : `我還 ${nameOf(id)} 了，登記一下`}</button>`}>
    <div class="dhead"><div class="row" style="justify-content:center;gap:14px"><${Av} id=${net >= 0 ? id : me} size=${52} /><span class="ink2" style="font-size:22px">→</span><${Av} id=${net >= 0 ? me : id} size=${52} /></div>
      <h3 style="margin-top:8px">${even ? '我們兩個打平了' : net > 0 ? `${nameOf(id)} 要給我` : `我要給 ${nameOf(id)}`}</h3>${!even && html`<div class="big" style=${`color:var(--${net > 0 ? 'plus' : 'minus'})`}>${money(Math.abs(net), cur)}</div><div class="sm ink2">≈ ${money(Math.abs(net), other(cur))}</div>`}
      <div class="xs ink2" style="margin-top:4px">只算我們兩人之間互相墊的錢，不含公費</div></div>
    <div class="sec-h"><h2>這個數字怎麼來的</h2><span class="sm ink2">${rows.length} 筆</span></div>
    ${rows.length ? html`<div class="list">${rows.map(([e, v]) => { const m = meta(e); return html`<button class="item" key=${e.id} onClick=${() => ctx.open({ k: 'detail', id: e.id })}><div class=${'ico ' + m.cls}><${Ico} n=${m.ic} /></div>
      <div class="grow"><div class="t ell">${m.title}</div><div class="s ell">${dayLabel(e.date).md} · ${e.type === 'transfer' ? m.sub : v > 0 ? `我幫 ${nameOf(id)} 付的` : `${nameOf(id)} 幫我付的`}</div></div>
      <div class="amt"><b class=${v > 0 ? 'plus' : 'minus'}>${v > 0 ? '+' : '−'}${money(Math.abs(v), cur)}</b><span>${v > 0 ? '他欠我' : '我欠他'}</span></div></button>`; })}</div>` : html`<div class="empty"><img src=${STK.cheer} alt="" />我們之間沒有互相墊錢</div>`}
  <//>`;
}

// 私帳餘額（分）：只算大家互相墊的錢，公費不算進來。正＝該收，負＝該付
function privBal(entries) { const o = Object.fromEntries(IDS.map(id => [id, 0])); for (const d of allPairs(entries.filter(e => !e.deleted), RATE)) { if (d.to in o) o[d.to] += d.cents; if (d.from in o) o[d.from] -= d.cents; } return o; }
const addDays = (iso, n) => { const [y, m, d] = iso.split('-').map(Number), t = new Date(y, m - 1, d + n); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; };
const dayDiff = (a, b) => { const f = x => { const [y, m, d] = x.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((f(a) - f(b)) / 864e5); };
const isoOf = ts => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

// ───────── 催款圖卡：正方形圖片，債主傳給欠錢的人 ─────────
const GREET = [
  ['早安', '☀️', '新的一天，新的還款機會。', '#FFF3D6'], ['午安', '🍱', '吃飽了嗎？吃飽了就可以轉帳了。', '#FFEFD9'], ['晚安', '🌙', '睡前轉個帳，比較好睡。', '#E8ECFA'],
  ['週末愉快', '🎉', '週末不用上班，剛好有空轉帳。', '#FDE9EF'], ['發薪日快樂', '💰', '聽說你今天領薪水。', '#E4F4E4'], ['好久不見', '👋', '我沒有忘記你，也沒有忘記那筆錢。', '#E6F1FA'],
  ['天冷了多穿一點', '🧣', '天氣冷，我的心也有點冷。', '#E3EEF6'], ['聖誕節快樂', '🎄', '聖誕老人不會幫你還。', '#E2F2E6'], ['新年快樂', '🎆', '新的一年，舊的帳不要帶過去。', '#FDEBD3'],
  ['恭喜發財', '🧧', '紅包我不用，還我錢就好。', '#FBE0DC'], ['元宵節快樂', '🏮', '猜燈謎：什麼東西越放越久？', '#FCE7CF'], ['情人節快樂', '💝', '愛可以慢慢來，錢不行。', '#FCE3EC'],
  ['端午節快樂', '🐲', '粽子綁得很緊，希望你的錢包沒有。', '#E3F2E1'], ['中秋節快樂', '🥮', '月圓人團圓，錢也該團圓了。', '#FFF0CC'], ['冬至快樂', '🍡', '吃了湯圓長一歲，帳也多放了一年。', '#F3E9F7'],
  ['生日快樂', '🎂', '祝你生日快樂。禮物我自己挑好了：還錢。', '#FFE9E0'],
];
const RSTK = ['look', 'cry', 'smirk', 'coin', 'mega', 'detective', 'bigheart', 'meh'];
const loadImg = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
async function drawRemind({ g, to, from, cents, stk }) {
  const W = 1080, c = document.createElement('canvas'); c.width = c.height = W; const x = c.getContext('2d'), F = (w, px) => `${w} ${px}px "PingFang TC","Noto Sans TC","Microsoft JhengHei",system-ui,sans-serif`;
  const rr = (X, Y, w, h, r) => { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); };
  x.fillStyle = g[3]; x.fillRect(0, 0, W, W); x.fillStyle = '#FFFDF8'; rr(44, 44, W - 88, W - 88, 56); x.fill(); x.strokeStyle = '#E9DCC3'; x.lineWidth = 4; x.stroke();
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#B4740A'; x.font = F(700, 58); x.fillText(`${g[1]} ${g[0]} ${g[1]}`, W / 2, 140);
  x.fillStyle = '#5B6B84'; x.font = F(500, 40); x.fillText(`${to}：`, W / 2, 222);
  x.fillStyle = '#1E3A5F'; let fs = 92; x.font = F(900, fs); const title = '你還願意還錢嗎？🥹'; while (x.measureText(title).width > W - 160 && fs > 50) { fs -= 4; x.font = F(900, fs); } x.fillText(title, W / 2, 322);
  try { const im = await loadImg(STK[stk] || STK.look), h = 400, w = h * im.width / im.height; x.drawImage(im, (W - w) / 2, 390, w, h); } catch { /* 沒圖也照樣出卡 */ }
  x.fillStyle = '#1E3A5F'; x.font = F(700, 50); x.fillText('「我還在等你還錢。」', W / 2, 838);
  x.fillStyle = '#5B6B84'; let f2 = 38; x.font = F(500, f2); while (x.measureText(g[2]).width > W - 180 && f2 > 26) { f2 -= 2; x.font = F(500, f2); } x.fillText(g[2], W / 2, 902);
  if (cents > 0) { x.fillStyle = '#C8553D'; x.font = F(800, 44); x.fillText(`¥${fmt(Math.round(cents / 100))}（≈ NT$${fmt(Math.round(cents / 100 * RATE))}）`, W / 2, 964); }
  x.fillStyle = '#8A93A3'; x.font = F(500, 30); x.fillText(`—— ${from} 敬上　·　KTeystoneWorks`, W / 2, cents > 0 ? 1014 : 980);
  return c;
}
function RemindSheet({ ctx, who, amount, onClose }) {
  const { me, all } = ctx; const owed = useMemo(() => { const o = {}; if (ctx.final) for (const t of ctx.plan) { if (t.to === me && !t.paid) o[t.from] = (o[t.from] || 0) + t.amount * 100; } else { const pr = pairsOf(all.filter(e => !e.deleted), me, RATE); for (const k of Object.keys(pr)) if (pr[k] >= 100) o[k] = pr[k]; } return o; }, [all, ctx.plan]);
  const first = who || Object.keys(owed).sort((a, b) => owed[b] - owed[a])[0] || IDS.find(id => id !== me);
  const [d, setD] = useState({ who: first, amt: amount != null ? String(amount) : owed[first] ? String(Math.round(owed[first] / 100)) : '', g: 0, stk: 'look' }), set = p => setD(o => ({ ...o, ...p }));
  const [url, setUrl] = useState(''), cv = useRef(null);
  useEffect(() => { let off = false; drawRemind({ g: GREET[d.g], to: nameOf(d.who), from: nameOf(me), cents: num(d.amt) * 100, stk: d.stk }).then(c => { if (off) return; cv.current = c; try { setUrl(c.toDataURL('image/png')); } catch { setUrl(''); } }); return () => { off = true; }; }, [d.who, d.amt, d.g, d.stk]);
  const fname = `還錢提醒-${nameOf(d.who)}.png`;
  const share = () => { const c = cv.current; if (!c) return; c.toBlob(async b => { if (!b) return; const f = new File([b], fname, { type: 'image/png' });
    try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = fname; document.body.appendChild(a); a.click(); a.remove(); ctx.toast('圖卡存好了，傳給他吧', STK.look, '', ''); } catch { ctx.toast('存不下來，長按圖片就可以儲存', STK.gasp); } }, 'image/png'); };
  return html`<${Sheet} title="催款圖卡" onClose=${onClose} full
    footer=${html`<div class="hint ok">LINE 裡面打開的話，長按圖片就可以儲存或傳給朋友</div><button class="btn" onClick=${share}>分享／存成圖片</button>`}>
    <div class="rcard">${url ? html`<img src=${url} alt="催款圖卡預覽" />` : html`<div class="ph">圖卡產生中…</div>`}</div>
    <div class="lbl">要提醒誰</div><${PersonRow} first=${Object.keys(owed).sort((a, b) => owed[b] - owed[a]).slice(0, 6)} value=${d.who} onPick=${id => set({ who: id, amt: owed[id] ? String(Math.round(owed[id] / 100)) : '' })} />
    <div class="lbl">金額<small>可不填，不填就不會印在圖上</small></div><${AmountBox} cur="JPY" setCur=${() => {}} value=${d.amt} onInput=${v => set({ amt: v })} noSwitch />
    <div class="lbl">問候語</div><div class="chips">${GREET.map((g, i) => html`<button type="button" key=${i} class=${'pre' + (d.g === i ? ' on' : '')} onClick=${() => set({ g: i })}>${g[1]} ${g[0]}</button>`)}</div>
    <div class="lbl">貼圖</div><div class="rstk">${RSTK.map(k => html`<button type="button" key=${k} class=${d.stk === k ? 'on' : ''} onClick=${() => set({ stk: k })}><img src=${STK[k]} alt="" /></button>`)}</div>
  <//>`;
}

// ───────── 這筆轉帳是怎麼算出來的 ─────────
function WhyBox({ ctx, t, list, onClose }) {
  const { all, cur } = ctx, m = c => money(c, cur);
  const D = useMemo(() => { const base = all.filter(e => !e.deleted && !(e.type === 'transfer' && e.settle)); return { pairs: allPairs(base, RATE).filter(x => x.cents >= 100) }; }, [all]);
  const side = id => { const owes = D.pairs.filter(x => x.from === id), owed = D.pairs.filter(x => x.to === id), priv = owed.reduce((a, x) => a + x.cents, 0) - owes.reduce((a, x) => a + x.cents, 0), total = priv, fund = 0;
    const tx = list.filter(x => x.from === id || x.to === id), planNet = tx.reduce((a, x) => a + (x.to === id ? x.amount : -x.amount), 0) * 100; return { id, owes, owed, fund, total, tx, planNet }; };
  const A = side(t.from), B = side(t.to), direct = D.pairs.find(x => (x.from === t.from && x.to === t.to) || (x.from === t.to && x.to === t.from));
  const via = !direct || direct.from !== t.from ? A.owes.map(x => x.to).find(c => D.pairs.some(y => y.from === c && y.to === t.to)) : null;
  const viaA = via && D.pairs.find(x => x.from === t.from && x.to === via), viaB = via && D.pairs.find(x => x.from === via && x.to === t.to);
  const off = [A, B].some(x => Math.abs(x.total - x.planNet) >= 200);
  const Block = X => html`<div class="whyb" key=${X.id}><div class="whyh"><${Av} id=${X.id} size=${30} /><b>${nameOf(X.id)} 原本的帳</b></div>
    ${X.owes.map(x => html`<div class="whyr" key=${'o' + x.to}><span>欠 ${nameOf(x.to)}</span><i class="minus">−${m(x.cents)}</i></div>`)}
    ${X.owed.map(x => html`<div class="whyr" key=${'i' + x.from}><span>${nameOf(x.from)} 欠 ${nameOf(X.id)}</span><i class="plus">+${m(x.cents)}</i></div>`)}
    ${Math.abs(X.fund) >= 100 && html`<div class="whyr"><span>公費結算<small>${X.fund > 0 ? '多繳的、幫公費墊的要拿回來' : '還沒繳的，或手上保管的要交出來'}</small></span><i class=${X.fund > 0 ? 'plus' : 'minus'}>${X.fund > 0 ? '+' : '−'}${m(Math.abs(X.fund))}</i></div>`}
    ${!X.owes.length && !X.owed.length && Math.abs(X.fund) < 100 && html`<div class="whyr"><span class="ink2">沒有其他帳</span></div>`}
    <div class="whyr sum"><span>全部加起來</span><i class=${X.total >= 0 ? 'plus' : 'minus'}>${X.total >= 0 ? '總共要收回 ' : '總共要付出 '}${m(Math.abs(X.total))}</i></div>
    <div class="whyh2">大清算安排成 ${X.tx.length} 筆</div>
    ${X.tx.map((x, i) => html`<div class=${'whyr' + (x.from === t.from && x.to === t.to ? ' this' : '')} key=${i}><span>${x.to === X.id ? `${nameOf(x.from)} 給 ${nameOf(X.id)}` : `給 ${nameOf(x.to)}`}${x.from === t.from && x.to === t.to ? html`<small>就是這一筆</small>` : ''}</span><i class=${x.to === X.id ? 'plus' : 'minus'}>${x.to === X.id ? '+' : '−'}${m(x.amount * 100)}</i></div>`)}
    <div class="whyr sum"><span>加起來</span><i>${X.planNet >= 0 ? '收回 ' : '付出 '}${m(Math.abs(X.planNet))}　${Math.abs(X.total - X.planNet) < 200 ? '✓ 一樣' : ''}</i></div></div>`;
  return html`<div class="veil" style="z-index:70" onClick=${e => e.target === e.currentTarget && onClose()}><div class="dialog why" role="dialog" aria-label="這筆是怎麼算的">
    <h3>${nameOf(t.from)} 給 ${nameOf(t.to)} ${m(t.amount * 100)}</h3><div class="xs ink2" style="margin-bottom:10px">這筆是怎麼算出來的？</div>
    <div class="note" style="text-align:left">${direct && direct.from === t.from ? html`他們之間直接的帳：<b>${nameOf(t.from)} 欠 ${nameOf(t.to)} ${m(direct.cents)}</b>。${Math.abs(direct.cents - t.amount * 100) >= 200 ? '金額不一樣，是因為大清算把兩個人跟其他人的帳也一起算進來了。' : ''}` : html`<b>${nameOf(t.from)} 和 ${nameOf(t.to)} 之間${direct ? '直接的帳方向不是這樣' : '沒有直接的帳'}，這筆是「代轉」。</b>`}
      <br />大清算不是照「誰欠誰」一筆一筆還，而是先算出<b>每個人總共該付或該收多少</b>（只算互相墊的錢，公費不算在裡面），再讓該付的人直接轉給該收的人，這樣全團轉最少筆。
      ${via && viaA && viaB ? html`<br /><br />例如：${nameOf(t.from)} 欠 ${nameOf(via)} ${m(viaA.cents)}，${nameOf(via)} 又欠 ${nameOf(t.to)} ${m(viaB.cents)}。與其讓錢經過 ${nameOf(via)} 轉兩手，不如 ${nameOf(t.from)} 直接給 ${nameOf(t.to)}。` : direct && direct.from === t.from ? '' : html`<br /><br />也就是說：${nameOf(t.from)} 本來要還別人的錢，改成給 ${nameOf(t.to)}；本來要還 ${nameOf(t.to)} 的人，就不用再另外轉。`}
      <br /><br /><b>每個人付出、收回的總額一塊錢都沒變</b>，下面可以對帳。</div>
    ${off && html`<div class="note warn" style="text-align:left;margin-top:8px">清單定案之後帳本有變動，所以下面「原本的帳」跟清單會有出入。到「誰欠誰」按重新計算就會對上。</div>`}
    ${Block(A)}${Block(B)}
    <button class="btn" style="margin-top:14px" onClick=${onClose}>懂了</button></div></div>`;
}

// 公費獨立列出來，不參加大清算
function FundNote({ ctx }) { const { S, cur } = ctx, left = S.fundIn - S.fundOut, keepers = IDS.filter(id => S.fundHeld[id] >= 100); if (!(S.fundIn > 0)) return null;
  return html`<div class="sec"><div class="sec-h"><h2>公費另外算<span class="en">不參加大清算</span></h2></div>
    <button class="card row" style="width:100%;text-align:left" onClick=${() => { ctx.open(null); ctx.go('fund'); }}><span class="ico c-fund"><${Ico} n="fund" /></span><div class="grow"><div class="t" style="font-weight:600;color:var(--navy)">公費還剩 ${money(left, cur)}</div><div class="s sm ink2">${keepers.length ? `由 ${keepers.map(nameOf).join('、')} 幫大家保管。` : ''}這是大家的錢，不是誰欠誰；最後一天搭車去機場會用掉，所以不放進轉帳清單。</div></div><span class="ink2">›</span></button></div>`; }

// ───────── 模擬大清算：照現在的帳試算，不會定案 ─────────
function SimSheet({ ctx, onClose }) {
  const { S, me, cur } = ctx; const [onlyMe, setOnlyMe] = useState(false), [why, setWhy] = useState(null);
  const { rounded, transfers } = useMemo(() => settle(ctx.priv), [ctx.priv]);
  const mine = transfers.filter(t => t.from === me || t.to === me), rest = transfers.filter(t => t.from !== me && t.to !== me);
  const net = rounded[me] || 0, total = transfers.reduce((a, t) => a + t.amount, 0);
  const rows = IDS.map(id => [id, rounded[id] || 0]).filter(x => x[1] !== 0).sort((a, b) => b[1] - a[1]), mx = Math.max(1, ...rows.map(x => Math.abs(x[1])));
  const copy = () => ctx.act.copyText([`【${CONFIG.appName}】模擬大清算（${clock(Date.now())} 試算，還沒定案）`, ...transfers.map(t => `・${nameOf(t.from)} → ${nameOf(t.to)}　¥${fmt(t.amount)}（≈ NT$${fmt(t.amount * RATE)}）`), `共 ${transfers.length} 筆轉帳。之後再記帳，數字會跟著變。`, `匯率：¥100 = NT$${(RATE * 100).toFixed(2)}（${CONFIG.rateDate}）`].join('\n'), '複製好了，貼到 LINE 群組吧');
  const Tx = (t, i) => html`<div class=${'tx tap' + (t.from === me || t.to === me ? ' mine' : '')} key=${i} role="button" onClick=${() => setWhy(t)}><${Av} id=${t.from} /><span class="arr">→</span><${Av} id=${t.to} /><div class="names"><b>${nameOf(t.from)}</b> 給<br /><b>${nameOf(t.to)}</b></div>
    <div class="v">${money(t.amount * 100, cur)}<div class="xs ink2" style="font-family:var(--sans);font-weight:400">≈ ${money(t.amount * 100, other(cur))}</div></div></div>`;
  return html`<${Sheet} title="模擬大清算" onClose=${onClose} full>
    <div class="card" style="text-align:center;background:var(--lime);border-color:var(--lime)"><img src=${STK.calc} alt="" style="width:92px;margin:0 auto" />
      <div class="sm ink2">如果現在就結帳，${nameOf(me)}</div>
      <div class="serif" style="font-size:20px;color:var(--navy);margin-top:2px">${net > 0 ? html`總共可以收回 <span class="plus">${money(net * 100, cur)}</span>` : net < 0 ? html`總共要給出 <span class="minus">${money(-net * 100, cur)}</span>` : '剛好不欠也不被欠'}</div>
      ${net !== 0 && html`<div class="xs ink2">≈ ${money(Math.abs(net) * 100, other(cur))}</div>`}</div>
    <div class="note" style="margin-top:12px">這是<b>試算</b>：把大家互相墊的錢全部加總抵銷，算出最少要轉幾筆。<b>公費不算在裡面</b>（最後一天搭車會用完，另外列）。不會定案、不會通知任何人，之後再記帳數字會跟著變。</div>
    ${transfers.length === 0 ? html`<div class="card sm ink2" style="margin-top:14px;text-align:center">目前大家互不相欠，沒有要轉的錢。</div>` : html`
    <div class="sec"><div class="sec-h"><h2>跟我有關<span class="en">${mine.length} 筆</span></h2><button class="link" onClick=${copy}>複製全部到 LINE</button></div>
      ${mine.length ? html`<div class="card">${mine.map(Tx)}</div>` : html`<div class="card sm ink2">你不用轉錢給任何人，也沒有人要轉給你。</div>`}</div>
    <div class="sec"><div class="sec-h"><h2>其他人<span class="en">${rest.length} 筆</span></h2><button class="link" onClick=${() => setOnlyMe(!onlyMe)}>${onlyMe ? '展開' : '收起來'}</button></div>
      ${!onlyMe && rest.length > 0 && html`<div class="card">${rest.map(Tx)}</div>`}
      <p class="xs ink2" style="margin:6px 4px 0">全團共 ${transfers.length} 筆轉帳、合計 ${money(total * 100, cur)}。<b>點任何一筆</b>可以看它是怎麼算出來的。</p></div>
    ${why && html`<${WhyBox} ctx=${ctx} t=${why} list=${transfers} onClose=${() => setWhy(null)} />`}
    <${FundNote} ctx=${ctx} />
    <div class="sec"><div class="sec-h"><h2>每個人的總帳<span class="en">不含公費</span></h2><span class="xs ink2">綠＝該收　紅＝該付</span></div>
      <div class="card">${rows.map(([id, v]) => html`<div class="bal" key=${id}><${Av} id=${id} /><div class="grow"><div class="sm">${nameOf(id)}${id === me ? html`<span class="tag ok">我</span>` : ''}</div>
        <div class="bar"><i style=${`${v >= 0 ? 'left:50%' : 'right:50%'};width:${(Math.abs(v) / mx) * 50}%;background:var(--${v >= 0 ? 'plus' : 'minus'})`}></i></div></div>
        <div class=${'v ' + (v > 0 ? 'plus' : 'minus')}>${v > 0 ? '+' : ''}${money(v * 100, cur)}</div></div>`)}</div></div>`}
  <//>`;
}

// ───────── 分頁：結算 ─────────
function SettleTab({ ctx }) {
  const { S, me, cur, all } = ctx;
  const fin = ctx.final, live = useMemo(() => all.filter(e => !e.deleted), [all]);
  const [more, setMore] = useState(false), [why, setWhy] = useState(null);
  const { rounded, transfers } = useMemo(() => settle(ctx.priv), [ctx.priv]);
  const pairs = useMemo(() => Object.entries(pairsOf(live, me, RATE)).filter(x => Math.abs(x[1]) >= 100).sort((a, b) => a[1] - b[1]), [live, me]);
  const everyone = useMemo(() => allPairs(live, RATE).filter(x => x.cents >= 100), [live]);
  const priv = useMemo(() => { const o = Object.fromEntries(IDS.map(id => [id, 0])); for (const d of allPairs(live, RATE)) { o[d.to] += d.cents; o[d.from] -= d.cents; } return o; }, [live]);
  const bal = fin ? Object.fromEntries(IDS.map(id => [id, rounded[id] * 100])) : priv;
  const mx = Math.max(1, ...IDS.map(id => Math.abs(bal[id])));
  const rows = IDS.map(id => [id, bal[id]]).filter(x => fin || Math.abs(x[1]) >= 100).sort((a, b) => b[1] - a[1]);
  const fundLeft = S.fundIn - S.fundOut, keepers = IDS.filter(id => S.fundHeld[id] >= 100);
  const copy = async () => {
    const lines = [`【${CONFIG.appName}】最終轉帳清單`, ...ctx.plan.map(t => `・${nameOf(t.from)} → ${nameOf(t.to)}　¥${fmt(t.amount)}（≈ NT$${fmt(t.amount * RATE)}）${t.paid ? '　已付' : ''}`), `匯率：¥100 = NT$${(RATE * 100).toFixed(2)}（${CONFIG.rateDate}）`].join('\n');
    try { await navigator.clipboard.writeText(lines); ctx.toast('已複製，貼到 LINE 群組吧', STK.yay); } catch { ctx.confirm({ text: lines, ok: '好', img: STK.read }); }
  };
  const plan = ctx.plan, todo = plan.filter(t => !t.paid);
  const mine = plan.filter(t => t.from === me || t.to === me), rest = plan.filter(t => t.from !== me && t.to !== me);
  const Tx = t => html`<div class=${'tx tap' + (t.from === me || t.to === me ? ' mine' : '') + (t.paid ? ' paid' : '')} key=${t.id} role="button" onClick=${ev => { if (!ev.target.closest('button')) setWhy(t); }}>
    <${Av} id=${t.from} /><span class="arr">→</span><${Av} id=${t.to} /><div class="names"><b>${nameOf(t.from)}</b> 給<br /><b>${nameOf(t.to)}</b></div>
    <div class="v">${money(t.amount * 100, cur)}<div class="xs ink2" style="font-family:var(--sans);font-weight:400">≈ ${money(t.amount * 100, other(cur))}</div></div>
    ${!t.paid && (t.from === me || t.to === me) && html`<button class="mini" aria-label="複製這一筆" onClick=${() => ctx.act.copyText(`【${CONFIG.appName}】大清算\n${nameOf(t.from)} 要給 ${nameOf(t.to)} ¥${fmt(t.amount)}（≈ NT$${fmt(t.amount * RATE)}）\n匯率 ¥100 = NT$${(RATE * 100).toFixed(2)}`, '複製好了，貼給對方')}>複製</button>`}
    ${t.paid ? html`<span class="tag ok">已付</span>` : html`<button class="mini" onClick=${() => ctx.confirm({ text: `${nameOf(t.from)} 已經把 ¥${fmt(t.amount)}（≈ NT$${fmt(t.amount * RATE)}）給 ${nameOf(t.to)} 了嗎？`, ok: '已付清', img: STK.coin, onOk: () => ctx.act.paySettle(t) })}>已付</button>`}</div>`;

  if (fin) return html`<div class="page">
    <div class="card" style="text-align:center;background:var(--lime);border-color:var(--lime)">
      <img src=${todo.length ? STK.calc : STK.cheer} alt="" style="width:110px;margin:0 auto" />
      <div class="serif" style="font-size:18px;color:var(--navy)">${todo.length ? `大清算：還有 ${todo.length} 筆轉帳要付` : plan.length ? '全部結清了，大家都是好朋友' : '大家本來就互不相欠'}</div>
      <div class="sm ink2" style="margin:2px 0 12px">大家互相墊的錢已經全部抵銷。公費另外算，不在這張清單裡</div>
      <button class="btn warm" onClick=${() => ctx.open({ k: 'reveal' })}>看傲人成績</button></div>
    ${ctx.stale && html`<div class="note warn" style="margin-top:12px">清單定案之後，帳本又有新增或修改。<button class="link" onClick=${() => ctx.confirm({ text: '要依照現在的帳重新計算轉帳清單嗎？\n已經按「已付」的錢會算進去，不用重付。', ok: '重新計算', img: STK.calc, onOk: () => ctx.act.setFinal(true) })}>重新計算清單</button></div>`}
    ${plan.length > 0 && html`<div class="sec"><div class="sec-h"><h2>照這張轉就結清<span class="en">${plan.length - todo.length} / ${plan.length} 已付</span></h2><button class="link" onClick=${copy}>複製到 LINE</button></div>
      <div class="card">${[...mine, ...rest].map(Tx)}</div><p class="xs ink2" style="margin:6px 4px 0"><b>點任何一筆</b>，可以看這筆錢是怎麼算出來的、為什麼是給這個人。清單在按下大清算時就定案了，付一筆不會影響其他人的金額。</p></div>`}
    ${why && html`<${WhyBox} ctx=${ctx} t=${why} list=${plan} onClose=${() => setWhy(null)} />`}
    ${(plan.length > 0 || live.some(e => e.type === 'transfer' && e.settle)) && (() => { const due = ctx.due, left = dayDiff(due, today());
      const ds = IDS.map(id => { const out = plan.filter(t => t.from === id); if (!out.length) return null; const un = out.filter(t => !t.paid); return { id, out, un, sum: un.reduce((a, t) => a + t.amount, 0) }; }).filter(Boolean);
      const owing = ds.filter(x => x.un.length).sort((a, b) => b.sum - a.sum), paidBefore = IDS.filter(id => !ds.some(x => x.id === id) && live.some(e => e.type === 'transfer' && e.settle && e.from === id)).map(id => ({ id, un: [] })), done = ds.filter(x => !x.un.length).concat(paidBefore);
      return html`<div class="sec"><div class="sec-h"><h2>付款進度<span class="en">${done.length} / ${owing.length + done.length} 人付清</span></h2><label class="link duebtn">期限 ${dayLabel(due).md} ✎<input type="date" value=${due} onChange=${e => e.target.value && ctx.act.setDue(e.target.value)} /></label></div>
        <div class=${'note' + (left < 0 && owing.length ? ' warn' : '')}>${owing.length ? (left > 0 ? `請在 ${dayLabel(due).md}（${dayLabel(due).w}）前付清，還有 ${left} 天。` : left === 0 ? '今天就是付清期限。' : `付清期限 ${dayLabel(due).md} 已經過了 ${-left} 天。`) : '全部的人都付清了，沒有老賴 🎉'}</div>
        ${owing.length > 0 && html`<div class="sec-h" style="margin-top:14px"><h2 style="font-size:14.5px">還欠著<span class="en">${owing.length} 人</span></h2></div><div class="card">${owing.map(x => { const mineAmt = x.un.filter(t => t.to === me).reduce((a, t) => a + t.amount, 0);
          return html`<div class="bal" key=${x.id}><${Av} id=${x.id} /><div class="grow"><div class="sm">${nameOf(x.id)}${x.id === me ? html`<span class="tag ok">我</span>` : ''}<span class=${'tag' + (left < 0 ? ' late' : '')}>${left < 0 ? `逾期 ${-left} 天・老賴觀察中` : left === 0 ? '今天到期' : `還有 ${left} 天`}</span></div>
            <div class="xs ink2">還有 ${x.un.length} 筆沒付：給 ${x.un.map(t => nameOf(t.to)).join('、')}</div></div>
            <div class="v minus">${money(x.sum * 100, cur)}</div>${mineAmt > 0 && html`<button class="mini" onClick=${() => ctx.open({ k: 'remind', who: x.id, amount: mineAmt })}>催一下</button>`}</div>`; })}</div>`}
        ${done.length > 0 && html`<div class="sec-h" style="margin-top:14px"><h2 style="font-size:14.5px">已付清<span class="en">${done.length} 人</span></h2></div><div class="card row" style="flex-wrap:wrap;gap:8px">${done.map(x => html`<span class="chip paidchip" key=${x.id}>✓ ${nameOf(x.id)}</span>`)}</div>`}</div>`; })()}
    <${FundNote} ctx=${ctx} />
    <div class="sec"><div class="sec-h"><h2>全員餘額<span class="en">不含公費</span></h2><span class="xs ink2">綠＝該收　紅＝該付</span></div>
      <div class="card">${rows.map(([id, v]) => html`<div class="bal" key=${id}><${Av} id=${id} /><div class="grow"><div class="sm">${nameOf(id)}${id === me ? html`<span class="tag ok">我</span>` : ''}</div>
        <div class="bar"><i style=${`${v >= 0 ? 'left:50%' : 'right:50%'};width:${(Math.abs(v) / mx) * 50}%;background:var(--${v >= 0 ? 'plus' : 'minus'})`}></i></div></div>
        <div class=${'v ' + (v > 0 ? 'plus' : v < 0 ? 'minus' : 'ink2')}>${v > 0 ? '+' : ''}${v === 0 ? '結清' : money(v, cur)}</div></div>`)}</div></div>
    ${live.some(e => e.type === 'transfer' && e.settle) ? html`<p class="xs ink2" style="text-align:center;margin-top:14px">已經有人付款了。還有帳要補的話直接記，這張清單會自動重算。</p>`
      : html`<button class="btn ghost" style="margin-top:14px" onClick=${() => ctx.confirm({ text: '還要繼續玩、繼續記帳嗎？\n切回旅途中模式後，首頁會改回顯示互相墊的錢。', ok: '回到旅途中', img: STK.go, onOk: () => ctx.act.setFinal(false) })}>還沒玩完？回到旅途中</button>`}
  </div>`;

  return html`<div class="page">
    <div class="sec" style="margin-top:4px"><div class="sec-h"><h2>我跟每個人<span class="en">互相墊的錢</span></h2><span class="xs ink2">不含公費</span></div>
      ${pairs.length ? html`<div class="list">${pairs.map(([id, v]) => html`<button class="item" key=${id} onClick=${() => ctx.open({ k: 'pair', id })}><${Av} id=${id} size=${40} /><div class="grow"><div class="t">${v > 0 ? `${nameOf(id)} 要給我` : `我要給 ${nameOf(id)}`}</div><div class="s">點開看是哪幾筆、登記還款</div></div><div class="amt"><b class=${v > 0 ? 'plus' : 'minus'}>${money(Math.abs(v), cur)}</b><span>≈ ${money(Math.abs(v), other(cur))}</span></div><span class="ink2">›</span></button>`)}</div>`
        : html`<div class="card row"><img src=${STK.cheer} alt="" style="width:76px" /><div class="sm ink2">${S.count ? '目前你跟其他人互不相欠。' : '還沒有帳。有人幫別人先付錢之後，這裡會列出誰要給誰。'}</div></div>`}</div>
    ${everyone.length > 0 && html`<div class="sec"><div class="sec-h"><h2>全團誰要給誰<span class="en">${everyone.length} 組</span></h2></div>
      <div class="card">${(more ? everyone : everyone.slice(0, 6)).map(d => html`<div class=${'tx' + (d.from === me || d.to === me ? ' mine' : '')} key=${d.from + d.to}><${Av} id=${d.from} /><span class="arr">→</span><${Av} id=${d.to} /><div class="names"><b>${nameOf(d.from)}</b> 給<br /><b>${nameOf(d.to)}</b></div><div class="v">${money(d.cents, cur)}</div></div>`)}
        ${everyone.length > 6 && html`<button class="btn ghost sm2" style="width:100%;margin-top:8px" onClick=${() => setMore(!more)}>${more ? '收合' : `看全部 ${everyone.length} 組`}</button>`}</div></div>`}
    ${(S.fundIn > 0) && html`<div class="sec"><div class="sec-h"><h2>公費<span class="en">另外算</span></h2></div>
      <button class="card row" style="width:100%;text-align:left" onClick=${() => ctx.go('fund')}><span class="ico c-fund"><${Ico} n="fund" /></span><div class="grow"><div class="t" style="font-weight:600;color:var(--navy)">還剩 ${money(fundLeft, cur)}</div><div class="s sm ink2">${keepers.length ? `由 ${keepers.map(nameOf).join('、')} 保管` : ''}，公費另外算，不參加大清算</div></div><span class="ink2">›</span></button></div>`}
    <div class="card" style="text-align:center;background:var(--lime);border-color:var(--lime);margin-top:20px">
      <img src=${STK.calc} alt="" style="width:100px;margin:0 auto" />
      <div class="serif" style="font-size:17px;color:var(--navy)">回國前最後一步：大清算</div>
      <div class="sm ink2" style="margin:2px 0 12px">把大家互相墊的錢一次抵銷，算出全團最少筆數的轉帳清單（公費另外算）</div>
      <button class="btn warm" disabled=${!S.count} onClick=${() => ctx.confirm({ text: '要開始大清算嗎？\n之後首頁和結算頁會改成顯示「最終轉帳清單」（公費另外算，不在裡面）。行程還沒結束的話可以隨時切回來。', ok: '開始大清算', img: STK.rich, onOk: () => { ctx.act.setFinal(true); ctx.open({ k: 'reveal' }); } })}>開始大清算</button></div>
    <button class="btn ghost" style="margin-top:12px" onClick=${() => ctx.open({ k: 'transfer' })}>有人先還錢了？登記還款</button>
  </div>`;
}

// ───────── 使用說明 ─────────
const GuideSheet = ({ onClose }) => html`<${Sheet} title="怎麼分帳" onClose=${onClose} full footer=${html`<button class="btn" onClick=${onClose}>知道了，開始記</button>`}>
  <div style="text-align:center"><img src=${STK.read} alt="" style="width:130px;margin:0 auto" /></div>
  ${[['1', '誰結帳，誰記', '在櫃檯掏錢（或刷卡）的那個人負責記一筆，這樣不會重複。忘了記也沒關係，任何人都能代記，系統遇到同天同金額會提醒。'],
    ['2', '照著三個問題填', '① 買了什麼、多少錢　② 誰有份　③ 誰付錢。\n付錢有三種：一個人先付全部／分開付（A 幫 B、C 先出，其他人各付各的）／用公費付。'],
    ['3', '沒提異議就算同意', '跟你有關的新帳會出現在首頁，看一眼就好，不按也算同意。不對就按「有異議」寫原因，由記錄人修改。\n別人欠你錢？按首頁「誰欠我錢」，自己把名字和金額記上去。'],
    ['4', '公費另外算', '「收公費」記誰繳了多少、誰保管；「公費支出」記花在哪。公費不參加大清算；最後有剩再由管理人處理。'],
    ['5', '回國前按「大清算」', '系統把所有互欠、公費一起抵銷，算出最少筆數的轉帳清單，可以直接複製到 LINE。']].map(([n, t, s]) => html`<div class="gstep" key=${n}><i>${n}</i><div><b>${t}</b><p>${s}</p></div></div>`)}
  <div class="note">所有金額都用日幣記；右上角可以隨時切換成台幣看換算。個人自己的花費（不用分的）可以記在「我的」最下面。</div>
<//>`;

// ───────── 分頁：我的 ─────────
function MeTab({ ctx }) {
  const { S, me, cur, all } = ctx;
  const mineP = all.filter(e => e.type === 'personal' && e.owner === me && !e.deleted).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.at - a.at));
  const todos = all.filter(e => e.type === 'todo' && e.owner === me && !e.deleted).sort((a, b) => (!!a.done - !!b.done) || b.at - a.at);
  const [td, setTd] = useState('');
  const addTodo = () => { const t = td.trim(); if (!t) return; ctx.act.saveEntry({ id: newId(), type: 'todo', owner: me, by: me, at: Date.now(), upd: Date.now(), text: t.slice(0, 120) }); setTd(''); };
  const cats = CATS.map(c => [c.name, (S.spentByCat[me][c.id] || 0) + (S.personalByCat[me][c.id] || 0)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
  return html`<div class="page">
    <div class="card row"><${Av} id=${me} size=${64} /><div class="grow"><div class="serif" style="font-size:20px;color:var(--navy)">${nameOf(me)}</div><div class="sm mute">記了 ${S.recorded[me]} 筆帳</div></div>
      <button class="mini" onClick=${() => ctx.open({ k: 'who' })}>換人</button></div>
    <div class="card"><div class="row"><img src=${STK.chart} alt="" style="width:84px;margin:-4px 0" /><div><div class="sm ink2">我這趟的旅費</div><div class="num" style="font-size:26px;font-weight:700;color:var(--navy)">${money(S.spent[me] + S.personal[me], cur)}</div><div class="xs mute">≈ ${money(S.spent[me] + S.personal[me], other(cur))}</div></div></div>
      <div class="stat3" style="margin-top:10px"><div><b>${money(S.spent[me], cur)}</b><span>團體分攤</span></div><div><b>${money(S.personal[me], cur)}</b><span>個人花費</span></div><div><b>${money(S.paid[me], cur)}</b><span>先墊出去</span></div></div>
      ${cats.length > 0 && html`<div style="margin-top:14px"><${Bars} rows=${cats} cur=${cur} /></div>`}</div>
    <div class="sec"><div class="sec-h"><h2>代辦清單<span class="en">幫誰買什麼、別忘了的事</span></h2>${todos.some(t => t.done) && html`<button class="link" onClick=${() => ctx.act.clearTodos(todos.filter(t => t.done))}>清掉已完成</button>`}</div>
      <div class="card todo"><form class="row" onSubmit=${e => { e.preventDefault(); addTodo(); }}><input class="fld" placeholder="例如：幫婆婆買錢包" maxlength="120" value=${td} onInput=${e => setTd(e.target.value)} enterkeyhint="done" /><button class="btn sm2" disabled=${!td.trim()}>加入</button></form>
        ${todos.map(t => html`<div class=${'trow' + (t.done ? ' done' : '')} key=${t.id}><button type="button" class="tck" aria-label=${t.done ? '標成未完成' : '標成完成'} aria-pressed=${!!t.done} onClick=${() => ctx.act.toggleTodo(t)}>${t.done && html`<${Ico} n="check" />`}</button><span class="grow">${t.text}</span><button type="button" class="x" aria-label="刪除" onClick=${() => ctx.act.removeEntry(t)}>×</button></div>`)}
        ${!todos.length && html`<p class="xs ink2" style="margin-top:10px">只有自己用的小清單，出門前、逛街時隨手記。</p>`}</div></div>
    <div class="sec"><div class="sec-h"><h2>個人記帳<span class="en">不用分的自己花費</span></h2><button class="link" onClick=${() => ctx.open({ k: 'personal' })}>＋ 記個人花費</button></div>
      ${mineP.length ? html`<div class="list">${mineP.map(e => html`<${EntryRow} e=${e} ctx=${ctx} key=${e.id} />`)}</div>`
        : html`<div class="card row"><img src=${STK.shop} alt="" style="width:86px" /><div class="sm ink2">自己買的藥妝、伴手禮記在這裡。<br />不用跟別人分的花費，不會算進大家的分帳。</div></div>`}</div>
    <div class="sec"><div class="sec-h"><h2>旅途小工具<span class="en">退稅、優惠券、還款</span></h2></div><div class="list">
      <button class="item" onClick=${() => ctx.open({ k: 'draft' })}><div class="ico c-other"><${Ico} n="camera" /></div><div class="grow"><div class="t">先拍再分</div><div class="s">收據先拍起來，晚上再慢慢分</div></div><span class="mute">›</span></button>
      <button class="item" onClick=${() => ctx.open({ k: 'tax' })}><div class="ico c-shop"><${Ico} n="shop" /></div><div class="grow"><div class="t">退稅收據</div><div class="s">免稅收據備份、離境檢查表、新制說明</div></div><span class="mute">›</span></button>
      <button class="item" onClick=${() => ctx.open({ k: 'shops' })}><div class="ico c-fund"><${Ico} n="coin" /></div><div class="grow"><div class="t">優惠券・退稅公司</div><div class="s">唐吉訶德、Bic 等條碼，各家退稅手續費</div></div><span class="mute">›</span></button>
      <button class="item" onClick=${() => ctx.open({ k: 'transfer' })}><div class="ico c-tr"><${Ico} n="tr" /></div><div class="grow"><div class="t">登記還款／私下借錢</div><div class="s">有人先還錢了，記一下</div></div><span class="mute">›</span></button>
    </div></div>
    <div class="sec"><div class="sec-h"><h2>全團<span class="en">紀錄與說明</span></h2></div><div class="list">
      <button class="item" onClick=${() => ctx.open({ k: 'col' })}><div class="ico c-fund"><${Ico} n="coin" /></div><div class="grow"><div class="t">犀牛圖鑑</div><div class="s">台詞卡、劇情卡、成就，還有排行榜</div></div><span class="mute">›</span></button>
      <button class="item" onClick=${() => ctx.open({ k: 'activity' })}><div class="ico c-transit"><${Ico} n="log" /></div><div class="grow"><div class="t">活動紀錄</div><div class="s">誰新增、修改、刪除了什麼</div></div><span class="mute">›</span></button>
      <button class="item" onClick=${ctx.act.copySummary}><div class="ico c-other"><${Ico} n="log" /></div><div class="grow"><div class="t">複製今日摘要</div><div class="s">貼到 LINE 群：今天花多少、誰還沒確認</div></div><span class="mute">›</span></button>
      <button class="item" onClick=${() => ctx.open({ k: 'guide' })}><div class="ico c-other"><${Ico} n="guide" /></div><div class="grow"><div class="t">怎麼分帳</div><div class="s">誰記、怎麼記、公費與清算的說明</div></div><span class="mute">›</span></button>
    </div></div>
    <div class="sec"><div class="sec-h"><h2>備份<span class="en">怕帳不見就存一份</span></h2></div><div class="list">
      <button class="item" onClick=${() => ctx.act.exportAll('csv')}><div class="ico c-stay"><${Ico} n="check" /></div><div class="grow"><div class="t">下載全部紀錄</div><div class="s">Excel 可開的 CSV，每晚存一份當備份</div></div><span class="mute">›</span></button>
      <button class="item" onClick=${() => ctx.act.exportAll('json')}><div class="ico c-stay"><${Ico} n="cloud" /></div><div class="grow"><div class="t">下載完整備份</div><div class="s">含修改紀錄的原始檔，出問題時給柯騰還原用</div></div><span class="mute">›</span></button>
      <button class="item" onClick=${() => ctx.open({ k: 'snaps' })}><div class="ico c-stay"><${Ico} n="cloud" /></div><div class="grow"><div class="t">自動備份</div><div class="s">這支手機每天自動存一份，保留 6 天</div></div><span class="mute">›</span></button>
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
        : html`<p class=${'sm ' + (bad ? 'minus' : 'mute')} style="min-height:22px;margin-top:10px">${bad ? '名單裡沒有這個名字，檢查一下有沒有錯字' : '認領後這支手機會記住你，之後點開就能直接分帳'}</p>`}
      <button class="btn" style="margin-top:14px" disabled=${!v.trim()}>${hit ? '就是我，開始分帳' : '認領帳號'}</button>
    </form>
    ${current && html`<button class="btn ghost" style="margin-top:10px" onClick=${onClose}>不換了</button>`}
    <div class="credit"><img src="assets/ktw-badgemark-slate.png" alt="KTeystoneWorks" /><div class="wm">KTeystoneWorks</div>出品・設計　柯騰</div></div>`;
}

// ───────── App ─────────
function Gate({ onOk }) {
  const [v, setV] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const go = async () => { if (busy || !v.trim()) return; setBusy(true); setMsg('');
    try { const key = await bookKeyOf(v), r = await checkBook(CONFIG.dbUrl, key);
      if (r === 'ok') { lsSet('hym:key', key); onOk(key); return; }
      setMsg(r === 'bad' ? '密碼不對，再確認一次' : '連不上網路。第一次進來要有網路才能確認密碼'); } catch { setMsg('這個瀏覽器不支援，請用 Safari 或 Chrome 開'); }
    setBusy(false); };
  return html`<div class="whoami">
    <img class="m" src=${msg ? STK.think : STK.peek} alt="" /><h1>${CONFIG.appName}</h1>
    <p class="ink2" style="margin-top:4px">這是我們這一團的帳本，請輸入通關密碼</p>
    <form class="claim" onSubmit=${e => { e.preventDefault(); go(); }}>
      <input class="fld" type="password" inputmode="numeric" placeholder="輸入密碼" value=${v} autocomplete="off" enterkeyhint="go" aria-label="密碼" onInput=${e => { setV(e.target.value); setMsg(''); }} />
      <p class=${'sm ' + (msg ? 'minus' : 'mute')} style="min-height:22px;margin-top:10px">${msg || '這支手機只要輸入一次，之後就不會再問'}</p>
      <button class="btn" style="margin-top:14px" disabled=${!v.trim() || busy}>${busy ? '確認中…' : '進入帳本'}</button>
    </form>
    <div class="credit"><img src="assets/ktw-badgemark-slate.png" alt="KTeystoneWorks" /><div class="wm">KTeystoneWorks</div>出品・設計　柯騰</div></div>`;
}
function App() {
  const [key, setKey] = useState(() => (CONFIG.dbUrl ? lsGet('hym:key', '') : 'local'));
  if (!key) return html`<${Gate} onOk=${setKey} />`;
  return html`<${Main} bookKey=${key} onLock=${() => { try { localStorage.removeItem('hym:key'); } catch { /* ignore */ } setKey(''); }} />`;
}
function Main({ bookKey, onLock }) {
  const [, force] = useState(0);
  const ref = useRef(null);
  if (!ref.current) ref.current = createStore({ dbUrl: CONFIG.dbUrl, tripId: CONFIG.tripId, bookKey: CONFIG.dbUrl ? bookKey : '', onChange: () => force(x => x + 1) });
  CONFIRM = c => setDlg(c);
  setExtra(ref.current.meta && ref.current.meta.pcards);
  useEffect(() => { if (!CONFIG.dbUrl) return; checkBook(CONFIG.dbUrl, bookKey).then(r => { if (r === 'bad') onLock(); }); }, []); // 密碼換過了 → 重新輸入
  useEffect(() => { const t = setTimeout(() => ref.current.snapshot(today()), 5000), i = setInterval(() => ref.current.snapshot(today()), 300000); return () => { clearTimeout(t); clearInterval(i); }; }, []);
  const store = ref.current;
  const [me, setMeS] = useState(() => { const v = lsGet('hym:me', ''); return PM[v] ? v : ''; });
  const [cur, setCurS] = useState(() => lsGet('hym:cur2', 'JPY'));
  CUR = cur;
  const [tab, setTab] = useState('home');
  const [sheet, setSheet] = useState(null), [dlg, setDlg] = useState(null), [toast, setToastRaw] = useState(null);
  const setToast = t => { if (!t) return setToastRaw(null);
    const say = t.say === undefined ? sayFor(t, me) : t.say, nt = { ...t, say };
    if (say && t.k && KIMG[t.k] && !t.undo) nt.img = STK[KIMG[t.k][Math.floor(Math.random() * KIMG[t.k].length)]];
    if (say && t.say === undefined) { buildCards(); const have = cardsOf(me, all, Object.values(store.logs || {})), now = Date.now(), add = {}; const id = hid(say); if (CARDS.m[id] && !have[id]) add[id] = now;
      const s2 = t.gift ? (STORY.filter(x => !have[x[0]]).sort(() => Math.random() - 0.5)[0] || null) : drawStory(t.k || 'ok', have, me); if (s2) { add[s2[0]] = now; nt.story = s2; }
      nt.fresh = !!add[id];
      if (Object.keys(add).length) { const cid = 'col-' + me, ex = all.find(e => e.id === cid); store.write(ex ? Object.fromEntries(Object.entries(add).map(([k, v]) => [`entries/${cid}/got/${k}`, v])) : { ['entries/' + cid]: { id: cid, type: 'col', owner: me, by: me, at: now, got: add } }); } }
    setToastRaw(nt); };
  const [seen, setSeen] = useState(() => { try { return new Set(JSON.parse(lsGet('hym:seenIds', '[]'))); } catch { return new Set(); } });
  const [, tick] = useState(0);
  useEffect(() => { if (!store.pending) return; const t = setInterval(() => tick(x => x + 1), 4000); return () => clearInterval(t); }, [store.pending]);
  const pushed = useRef(false), lp = useRef(null), tabPushed = useRef(false), skipPop = useRef(0), nav = useRef({});
  const [pull, setPull] = useState(0);
  const [menu, setMenu] = useState(false);
  useEffect(() => { const on = () => { if (skipPop.current > 0) { skipPop.current--; return; } if (!nav.current.open && nav.current.tab !== 'home') { tabPushed.current = false; setTab('home'); window.scrollTo(0, 0); return; } if (BACK && BACK()) { try { history.pushState({ sheet: 1 }, ''); } catch { /* ignore */ } return; } pushed.current = false; setSheet(null); setDlg(null); setMenu(false); }; window.addEventListener('popstate', on); return () => window.removeEventListener('popstate', on); }, []);
  useEffect(() => { try { const open = !!(sheet || dlg || menu); if (open && !pushed.current) { history.pushState({ sheet: 1 }, ''); pushed.current = true; } else if (!open && pushed.current) { pushed.current = false; skipPop.current++; history.back(); } } catch { /* ignore */ } }, [sheet, dlg, menu]);
  nav.current = { open: !!(sheet || dlg || menu), tab };
  // 返回手勢（Android）：在其他分頁時先回到「分帳」，不會直接離開
  useEffect(() => { try { if (tab !== 'home' && !tabPushed.current) { history.pushState({ tab: 1 }, ''); tabPushed.current = true; } else if (tab === 'home' && tabPushed.current && !nav.current.open) { tabPushed.current = false; skipPop.current++; history.back(); } } catch { /* ignore */ } }, [tab]);
  // 下拉更新：在頁面最上方往下拉，放開就重新整理
  useEffect(() => { let y0 = null, d = 0;
    const st = e => { y0 = (window.scrollY <= 0 && !nav.current.open && e.touches.length === 1) ? e.touches[0].clientY : null; d = 0; };
    const mv = e => { if (y0 == null) return; d = e.touches[0].clientY - y0; if (window.scrollY > 0) { y0 = null; d = 0; setPull(0); return; } setPull(d > 12 ? Math.min(110, (d - 12) * 0.5) : 0); };
    const en = () => { if (y0 != null && (d - 12) * 0.5 >= 64) { setPull(-1); setTimeout(() => location.reload(), 250); } else setPull(0); y0 = null; d = 0; };
    window.addEventListener('touchstart', st, { passive: true }); window.addEventListener('touchmove', mv, { passive: true }); window.addEventListener('touchend', en); window.addEventListener('touchcancel', en);
    return () => { window.removeEventListener('touchstart', st); window.removeEventListener('touchmove', mv); window.removeEventListener('touchend', en); window.removeEventListener('touchcancel', en); }; }, []);
  const all = useMemo(() => Object.entries(store.entries || {}).map(([id, e]) => norm({ ...e, id })).filter(e => e && e.type && e.at), [store.entries]);
  const fmeta = store.meta && store.meta.final, final = !!fmeta;
  // 帳本指紋：有人新增、修改、刪除（清算付款除外）就會變，用來提醒「清單要重算」
  const priv = useMemo(() => privBal(all), [all]);
  const ledgerSig = useMemo(() => { const b = privBal(all.filter(e => !e.settle)); let h = 7; for (const id of IDS) h = (Math.imul(h, 31) + Math.round(b[id] / 100)) | 0; return String(h); }, [all]);
  const plan = useMemo(() => (fmeta ? (Array.isArray(fmeta.plan) ? fmeta.plan : Object.values(fmeta.plan || {})).map(t => ({ ...t, id: `st-${fmeta.at.toString(36)}-${t.from}-${t.to}` })).map(t => ({ ...t, paid: !!(store.entries[t.id] && !store.entries[t.id].deleted) })) : []), [fmeta, store.entries]);
  // 公費管理人：最近一次收公費指定的保管人
  const keeper = useMemo(() => { const f = all.filter(e => e.type === 'fundIn' && !e.deleted).sort((a, b) => b.at - a.at)[0]; return f ? f.collector : ''; }, [all]);
  const S = useMemo(() => summarize(all, P, RATE), [all]);
  const unread = useMemo(() => Object.values(store.logs || {}).some(l => l.by !== me && !seen.has(l.id)), [store.logs, seen, me]);
  useEffect(() => { if (toast) buzz([10, 36, 14]); }, [toast]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), toast.undo ? 6000 : toast.story || toast.ach ? 6000 : toast.again ? 4200 : toast.say ? 2600 : 1800); return () => clearTimeout(t); }, [toast]);
  useEffect(() => { window.scrollTo(0, 0); }, [tab]);

  const log = (text, eid) => { const id = newId(); return { ['logs/' + id]: { id, at: Date.now(), by: me, text, ...(eid ? { eid } : {}) } }; };
  const label = e => `「${meta(e).title}」${orig(entryAmount(e), e.currency)}`;
  const act = {
    saveEntry(e, prev) {
      let text;
      if (!prev) text = (e.type === 'fundIn' ? `發起收公費：每人 ${orig(e.each || 0, e.currency)}，${e.expect.length} 人，交給 ${nameOf(e.collector)} 保管` : e.type === 'transfer' ? `登記${e.title}：${nameOf(e.from)} → ${nameOf(e.to)} ${orig(e.amount, e.currency)}` : !isGroup(e) ? null : e.treat ? `請客啦！${label(e)}，請了 ${e.people.length} 人` : e.fund ? `向公費請款${label(e)}（${Object.keys(claimsOf(e)).map(nameOf).join('、')} 先墊）` : `記了${label(e)}（${meta(e).sub}）`);
      else {
        const ch = [];
        if (prev.title !== e.title) ch.push(`品名 ${prev.title}→${e.title}`);
        if (entryAmount(prev) !== entryAmount(e) || prev.currency !== e.currency) ch.push(`金額 ${orig(entryAmount(prev), prev.currency)}→${orig(entryAmount(e), e.currency)}`);
        { const pw = x => (x.fund ? '公費' : payersOf(x).map(nameOf).join('、')); if (e.type === 'expense') { if (pw(prev) !== pw(e)) ch.push(`付款人 ${pw(prev)}→${pw(e)}`); else if (JSON.stringify(payMap(prev)) !== JSON.stringify(payMap(e))) ch.push('誰幫誰付'); } }
        if (JSON.stringify(prev.shares) !== JSON.stringify(e.shares)) ch.push('分攤方式');
        if (!!prev.treat !== !!e.treat) ch.push(e.treat ? '改成請客' : '取消請客');
        if (prev.date !== e.date) ch.push(`日期 ${prev.date}→${e.date}`);
        text = !isGroup(e) ? null : `修改了${label(e)}${ch.length ? '：' + ch.join('、') : ''}`;
      }
      if (!prev) store.write({ ['entries/' + e.id]: e, ...(text ? log(text, e.id) : {}) });
      else {
        const empty = v => v == null || v === '' || (typeof v === 'object' && !Object.keys(v).length);
        const money$ = ['amount', 'currency', 'shares', 'payer', 'paidFor', 'claims', 'treat', 'fund', 'collector', 'each', 'from', 'to'];
        if (isGroup(e) && money$.every(f => JSON.stringify(empty(e[f]) ? null : e[f]) === JSON.stringify(empty(prev[f]) ? null : prev[f]))) e.upd = prev.upd;
        const u = {}, skip = new Set(['id', 'disputes', 'acks', 'deleted']);
        for (const k of new Set([...Object.keys(prev), ...Object.keys(e)])) if (!skip.has(k)) { const v = e[k] === undefined || e[k] === '' && k !== 'title' ? (k === 'note' ? '' : null) : e[k]; if (!(empty(v) && empty(prev[k])) && JSON.stringify(v) !== JSON.stringify(prev[k] === undefined ? null : prev[k])) u[`entries/${e.id}/${k}`] = Array.isArray(v) && !v.length ? null : v && typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length ? null : v; }
        store.write({ ...u, ...(text ? log(text, e.id) : {}) });
      }
      if (e.type === 'todo' || e.type === 'draft' || e.type === 'tax') return;
      if (e.type === 'transfer' && e.settle) return;
      const d0 = isGroup(e) ? (effects(e, RATE).deltas[me] || 0) : 0;
      const k = e.type === 'personal' ? 'personal' : e.type === 'transfer' ? 'repay' : e.type === 'fundIn' || e.fund ? 'fund' : e.treat ? 'treat' : d0 < 0 ? 'owe' : d0 > 0 ? 'lend' : 'ok';
      setToast({ text: prev ? '改好了，已經儲存！' : e.treat ? '請客記下來了，帥！' : '已經儲存了！', k, food: e.cat === 'food', img: e.treat ? STK.heart : k === 'owe' ? STK.look : k === 'lend' ? STK.coin : k === 'repay' ? STK.cheer : k === 'fund' ? STK.piggy : k === 'personal' ? STK.shop : STK.yay , again: !prev && e.type === 'expense' && !e.fund && !e.owed ? () => { setToastRaw(null); setSheet({ k: 'add', preset: { date: e.date, payer: e.payer || me } }); } : null });
    },
    copyText(text, okMsg) { const done = () => setToast({ text: okMsg || '複製好了', img: STK.read });
      const fb = () => { try { const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); done(); } catch { setToast({ text: '複製失敗，請再試一次', img: STK.gasp }); } };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fb); else fb(); },
    downloadJSON(obj, name) { try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json;charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); setToast({ text: '備份下載了', img: STK.yay }); } catch { setToast({ text: '這個瀏覽器不能下載，請用 Safari 或 Chrome 開', img: STK.gasp }); } },
    copySummary() {
      const d = today(), g = all.filter(e => !e.deleted && isGroup(e)), td = g.filter(e => e.date === d && e.type === 'expense');
      const tot = td.reduce((a, e) => a + toCents(e.amount, e.currency, RATE), 0);
      const wait = P.map(p => [p.name, g.filter(e => needAck(e, p.id)).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
      const dsp = g.filter(e => Object.values(e.disputes).some(x => x.status === 'open')).length, drafts = all.filter(e => e.type === 'draft' && !e.deleted).length, due = Object.values(S.fundDue).reduce((a, b) => a + b, 0);
      const lines = [`【${CONFIG.appName}】${dayLabel(d).md} 今日摘要`, td.length ? `今天記了 ${td.length} 筆，全團共花 ${money(tot, 'JPY')}` : '今天還沒有人記帳',
        wait.length ? `還沒看新帳的人：${wait.map(([n, c]) => `${n} ${c} 筆`).join('、')}（沒提異議就算同意）` : '新的帳大家都看過了 👏', dsp ? `有異議還沒處理：${dsp} 筆` : '', drafts ? `還沒分的收據：${drafts} 張` : '',
        S.fundIn > 0 ? `公費池還有 ${money(S.fundIn - S.fundOut, 'JPY')}${due >= 100 ? `（待發款 ${money(due, 'JPY')}）` : ''}` : '', `打開確認 → ${location.origin + location.pathname}`].filter(Boolean).join('\n');
      const done = () => setToast({ text: '摘要複製好了，貼到 LINE 群組', img: STK.read });
      const fb = () => { try { const ta = document.createElement('textarea'); ta.value = lines; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); done(); } catch { setToast({ text: '複製失敗，請再試一次', img: STK.gasp }); } };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(lines).then(done, fb); else fb();
    },
    exportAll(kind) {
      const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"', nm = ids => ids.map(nameOf).join('、');
      const TYPE = { expense: '分帳', fundIn: '收公費', transfer: '還款／轉帳', personal: '個人花費', draft: '待分收據', todo: '代辦', tax: '退稅收據' };
      let body, name, mime;
      if (kind === 'json') { body = JSON.stringify({ exportedAt: new Date().toISOString(), by: nameOf(me), entries: store.entries, logs: store.logs, meta: store.meta }, null, 1); name = 'json'; mime = 'application/json'; }
      else { const rows = [['日期', '類型', '品名', '金額', '幣別', '誰付／誰墊', '有份的人', '每人分攤（日圓）', '記錄人', '備註', '狀態']];
        for (const e of all.filter(x => TYPE[x.type] && (isGroup(x) || x.owner === me || x.by === me)).sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.at - b.at)) { const fx = isGroup(e) ? effects(e, RATE) : null;
          rows.push([e.date || '', TYPE[e.type] + (e.fund ? '（公費）' : e.treat ? '（請客）' : ''), e.type === 'transfer' ? `${nameOf(e.from)} → ${nameOf(e.to)}` : e.title || e.shop || e.text || e.note || '', e.type === 'fundIn' ? fx.total / 100 : e.amount || '', e.currency || '',
            e.type === 'expense' ? nm(payersOf(e)) : e.type === 'fundIn' ? `${nameOf(e.collector)} 保管` : nameOf(e.payer || e.owner || e.from || ''), fx && e.type !== 'transfer' ? nm(Object.keys(fx.sharesC)) : '', fx && e.type === 'expense' ? Object.entries(fx.sharesC).map(([k, v]) => `${nameOf(k)} ${v / 100}`).join('、') : '', nameOf(e.by), e.note || '', e.deleted ? '已刪除' : '']); }
        body = '﻿' + rows.map(r => r.map(q).join(',')).join('\r\n'); name = 'csv'; mime = 'text/csv'; }
      try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: mime + ';charset=utf-8' })); a.download = `還錢帳本-${today()}.${name}`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); setToast({ text: '備份下載了', img: STK.yay }); }
      catch { setToast({ text: '這個瀏覽器不能下載，請用 Safari 或 Chrome 開', img: STK.gasp }); }
    },
    taxCheck(k, on, exists) { const id = 'tfc-' + me; store.write(exists ? { [`entries/${id}/done/${k}`]: on ? true : null } : { ['entries/' + id]: { id, type: 'tfc', owner: me, by: me, at: Date.now(), done: { [k]: true } } }); },
    doneDraft(id) { store.write({ [`entries/${id}/deleted`]: true }); },
    toggleTodo(t) { store.write({ [`entries/${t.id}/done`]: t.done ? null : Date.now() }); },
    clearTodos(list) { const u = {}; for (const t of list) u[`entries/${t.id}/deleted`] = true; store.write(u); },
    removeEntry(e) { if (e.type === 'todo' || e.type === 'tax') { store.write({ [`entries/${e.id}/deleted`]: true }); return; } store.write({ [`entries/${e.id}/deleted`]: true, [`entries/${e.id}/upd`]: Date.now(), ...(!isGroup(e) ? {} : log(`刪除了${label(e)}`, e.id)) });
      setToast({ text: '已刪除', k: 'del', img: STK.hide, undo: () => { store.write({ [`entries/${e.id}/deleted`]: null, [`entries/${e.id}/upd`]: Date.now(), ...(!isGroup(e) ? {} : log(`復原了${label(e)}`, e.id)) }); setToast({ text: '救回來了', img: STK.yay }); } }); },
    dispute(e, text) { const did = newId(); store.write({ [`entries/${e.id}/disputes/${did}`]: { by: me, at: Date.now(), text, status: 'open' }, ...log(`對${label(e)}有異議：${text}`, e.id) }); setToast({ text: `異議送出了，${nameOf(e.by)} 打開就會看到`, k: 'dispute', img: STK.shock }); },
    resolve(e, did, status, reply) { store.write({ [`entries/${e.id}/disputes/${did}/status`]: status, [`entries/${e.id}/disputes/${did}/reply`]: (reply || '').trim() || null, [`entries/${e.id}/disputes/${did}/doneAt`]: Date.now(),
      ...log(`${status === 'accepted' ? '接受了' : '決定維持原樣，回覆'} ${nameOf(e.disputes[did].by)} 對${label(e)}的異議${reply ? '：' + reply.trim() : ''}`, e.id) }); },
    ack(e) { store.write({ [`entries/${e.id}/acks/${me}`]: e.upd }); setToast({ text: '看過了！', k: 'ack', img: STK.yay }); },
    reimburse(e, cid, cents) { const k = keeper || me; store.write({ [`entries/${e.id}/reimb/${cid}`]: k, ...log(`發了公費 ${money(cents, 'JPY')} 給 ${nameOf(cid)}（${meta(e).title}）`, e.id) }); setToast({ text: '已發款，公費池扣掉了', k: 'fund', img: STK.coin }); },
    markPaid(e, ids, on) { const u = {}; for (const id of ids) u[`entries/${e.id}/shares/${id}`] = on ? (e.each || Object.values(e.shares)[0] || 0) : null; store.write({ ...u, ...log(on ? `收到 ${ids.length <= 3 ? ids.map(nameOf).join('、') : ids.length + ' 人'} 的公費` : `取消了 ${ids.map(nameOf).join('、')} 的已繳紀錄`, e.id) }); },
    setFinal(on, why) { const id = newId(); const plan = on ? settle(priv).transfers : null; store.write({ 'meta/final': on ? { at: Date.now(), by: me, sig: ledgerSig, nofund: true, plan: plan.length ? plan : null } : null, ['logs/' + id]: { id, at: Date.now(), by: me, text: why || (on ? '啟動了大清算' : '把帳本切回旅途中模式') } }); },
    setDue(v) { const id = newId(); store.write({ 'meta/due': v, ['logs/' + id]: { id, at: Date.now(), by: me, text: `把大清算付清期限改成 ${dayLabel(v).md}` } }); },
    ackAll(list) { const u = {}; for (const e of list) u[`entries/${e.id}/acks/${me}`] = e.upd; const id = newId(); u['logs/' + id] = { id, at: Date.now(), by: me, text: `看過了 ${list.length} 筆帳` }; store.write(u); setToast({ text: `${list.length} 筆都看過了！`, k: 'ack', img: STK.yay }); },
    paySettle(t) { const f = store.meta.final; if (!f) return; const id = `st-${f.at.toString(36)}-${t.from}-${t.to}`; if (store.entries[id] && !store.entries[id].deleted) return;
      const now = Date.now(); store.write({ ['entries/' + id]: { id, type: 'transfer', at: now, by: me, upd: now, title: '清算付款', from: t.from, to: t.to, currency: 'JPY', amount: t.amount, date: today(), settle: true }, ...log(`清算付款：${nameOf(t.from)} 給 ${nameOf(t.to)} ¥${fmt(t.amount)}`, id) }); setToast({ text: '收到，帳清了一筆！', k: 'repay', img: STK.cheer }); },
    pressSettle() { const recent = Object.values(store.logs || {}).some(l => l.by === me && l.kind === 'settle' && Date.now() - l.at < 3600e3); if (!recent) { const id = newId(); store.write({ ['logs/' + id]: { id, at: Date.now(), by: me, kind: 'settle', text: '按下了大清算，偷看了傲人成績' } }); } },
  };
  const setMe = id => { const first = !Object.values(store.logs || {}).some(l => l.by === id); lsSet('hym:me', id); setMeS(id);
    if (first) { const lid = 'join-' + id; store.write({ ['logs/' + lid]: { id: lid, at: Date.now(), by: id, text: '加入了帳本' } }); } };
  // 舊的大清算清單把公費算進去了：改成不含公費，自動重算一次（已付的會算進去）
  useEffect(() => { if (!me || !fmeta || fmeta.nofund || !all.length) return; const t = setTimeout(() => act.setFinal(true, '公費改成不參加大清算，轉帳清單已自動重新計算'), 1200); return () => clearTimeout(t); }, [me, !!fmeta && !fmeta.nofund, all.length > 0]);
  // 新成就通知＋每天登入禮（大放送）
  const achMine = useMemo(() => (me ? achAll(all, Object.values(store.logs || {}))[me] || [] : []), [all, store.logs, me]);
  useEffect(() => { if (!me || !all.length || (navigator.webdriver && !lsGet('hym:testgift', ''))) return; const t = setTimeout(() => { if (document.querySelector('.sheet, .veil')) return;
    const key = 'hym:ach:' + me; let seen = null; try { seen = JSON.parse(lsGet(key, 'null')); } catch { /* ignore */ }
    const fresh = achMine.filter(id => !seen || !seen.includes(id)); const giftDue = lsGet('hym:gift', '') !== String(slotNo());
    if (!fresh.length && !giftDue) return; lsSet(key, JSON.stringify(achMine)); const names = fresh.map(id => (ACH.find(a => a[0] === id) || [])[2]).filter(Boolean);
    const achTxt = fresh.length ? (seen ? `解鎖成就「${names[0]}」${names.length > 1 ? `等 ${names.length} 個` : ''}` : `你已經有 ${names.length} 個成就`) : '';
    if (giftDue) { lsSet('hym:gift', String(slotNo())); setToast({ text: '大放送！犀牛送你一張', k: 'ok', gift: true, ach: achTxt || null }); }
    else setToast({ text: '新成就！', k: 'ok', say: '', img: STK.party, ach: achTxt });
  }, 1800); return () => clearTimeout(t); }, [achMine.join(','), me, all.length > 0]);
  useEffect(() => { if (me && !lsGet('hym:guide', '')) { lsSet('hym:guide', '1'); setSheet({ k: 'guide' }); } }, [me]);
  const due = (store.meta && typeof store.meta.due === 'string' && /^\d{4}-\d\d-\d\d$/.test(store.meta.due) && store.meta.due) || addDays(isoOf(fmeta ? fmeta.at : Date.now()), 7);
  const ctx = { store, me, cur, all, S, act, final, keeper, plan, priv, due, stale: final && fmeta.sig !== ledgerSig, show: e => disp(entryAmount(e), e.currency), open: setSheet, go: setTab, confirm: setDlg, toast: (text, img, k, say) => setToast({ text, img, k, ...(say !== undefined ? { say } : {}) }) };

  if (!me) return html`<${WhoAmI} onPick=${setMe} />`;
  if (sheet && sheet.k === 'who') return html`<${WhoAmI} current=${me} onPick=${id => { setMe(id); setSheet(null); }} onClose=${() => setSheet(null)} />`;
  const close = () => setSheet(null);
  const TABS = [['home', '分帳', I.book], ['fund', '公費', I.pouch], null, ['settle', '誰欠誰', I.scale], ['me', '我的', I.me]];
  return html`
    <header class="top"><img src=${STK.coin} alt="" style="width:42px;margin:-4px -2px -4px -4px" />
      <div class="grow"><h1 class="ell">${CONFIG.appName}</h1><div class="by">KTEYSTONEWORKS · 分帳</div></div>
      <div class="pill" role="group" aria-label="顯示幣別">${['JPY', 'TWD'].map(c => html`<button class=${cur === c ? 'on' : ''} onClick=${() => { setCurS(c); lsSet('hym:cur2', c); }}>${sym(c)}</button>`)}</div>
      <button class="iconbtn" aria-label="活動紀錄" onClick=${() => { const ids = Object.keys(store.logs || {}).sort().slice(-600); setSeen(new Set(ids)); lsSet('hym:seenIds', JSON.stringify(ids)); setSheet({ k: 'activity' }); }}>${I.bell}${unread && html`<i class="dot"></i>`}</button></header>
    ${tab === 'home' && html`<${Home} ctx=${ctx} />`}${tab === 'fund' && html`<${FundTab} ctx=${ctx} />`}${tab === 'settle' && html`<${SettleTab} ctx=${ctx} />`}${tab === 'me' && html`<${MeTab} ctx=${ctx} />`}
    ${pull !== 0 && html`<div class=${'ptr' + (pull < 0 ? ' go' : pull >= 64 ? ' ok' : '')} style=${`transform:translate(-50%, ${pull < 0 ? 64 : pull}px)`}><i></i>${pull < 0 ? '更新中…' : pull >= 64 ? '放開就更新' : '往下拉更新'}</div>`}
    <nav class="tabs">${TABS.map(t => t ? html`<button key=${t[0]} class=${tab === t[0] ? 'on' : ''} onClick=${() => setTab(t[0])}>${t[2]}${t[1]}</button>`
      : html`<button key="add" aria-label="記一筆" onContextMenu=${e => e.preventDefault()} onPointerDown=${() => { lp.current = setTimeout(() => { lp.current = 'fired'; setMenu(true); }, 480); }} onPointerUp=${() => { if (lp.current !== 'fired') clearTimeout(lp.current); }} onPointerLeave=${() => { if (lp.current !== 'fired') clearTimeout(lp.current); }}
        onClick=${() => { if (lp.current === 'fired') { lp.current = null; return; } setSheet(tab === 'fund' ? { k: 'fundOut' } : { k: 'add' }); }}><span class="key">${I.key}</span><span class="keylbl">記一筆</span></button>`)}</nav>
    ${sheet && sheet.k === 'add' && html`<${AddSheet} key=${(sheet.edit && sheet.edit.id) || (sheet.preset && sheet.preset.draftId) || 'new'} ctx=${ctx} edit=${sheet.edit} preset=${sheet.preset} onClose=${close} />`}
    ${sheet && sheet.k === 'fundIn' && html`<${FundInSheet} ctx=${ctx} edit=${sheet.edit} onClose=${close} />`}
    ${sheet && sheet.k === 'fundOut' && html`<${FundOutSheet} key=${(sheet.edit && sheet.edit.id) || 'newf'} ctx=${ctx} edit=${sheet.edit} preset=${sheet.preset} onClose=${close} />`}
    ${sheet && sheet.k === 'transfer' && html`<${TransferSheet} ctx=${ctx} edit=${sheet.edit} preset=${sheet.preset} onClose=${close} />`}
    ${sheet && sheet.k === 'pair' && html`<${PairSheet} key=${sheet.id} ctx=${ctx} id=${sheet.id} onClose=${close} />`}
    ${sheet && sheet.k === 'guide' && html`<${GuideSheet} onClose=${close} />`}
    ${sheet && sheet.k === 'draft' && html`<${DraftSheet} ctx=${ctx} onClose=${close} />`}
    ${sheet && sheet.k === 'tax' && html`<${TaxSheet} ctx=${ctx} onClose=${close} />`}
    ${sheet && sheet.k === 'remind' && html`<${RemindSheet} key=${'rm' + (sheet.who || '')} ctx=${ctx} who=${sheet.who} amount=${sheet.amount} onClose=${close} />`}
    ${sheet && sheet.k === 'sim' && html`<${SimSheet} ctx=${ctx} onClose=${close} />`}
    ${sheet && sheet.k === 'shops' && html`<${ShopSheet} ctx=${ctx} onClose=${close} />`}
    ${sheet && sheet.k === 'owe' && html`<${OweSheet} ctx=${ctx} onClose=${close} />`}
    ${sheet && sheet.k === 'col' && html`<${ColSheet} key=${sheet.focus || sheet.tab || 'col'} ctx=${ctx} focus=${sheet.focus} tab0=${sheet.tab} onClose=${close} />`}
    ${sheet && sheet.k === 'snaps' && html`<${SnapSheet} ctx=${ctx} onClose=${close} />`}
    ${sheet && sheet.k === 'taxAdd' && html`<${TaxAddSheet} key=${(sheet.edit && sheet.edit.id) || 'newt'} ctx=${ctx} edit=${sheet.edit} onClose=${close} />`}
    ${sheet && sheet.k === 'personal' && html`<${PersonalSheet} key=${(sheet.edit && sheet.edit.id) || 'new'} ctx=${ctx} edit=${sheet.edit} onClose=${close} />`}
    ${sheet && sheet.k === 'detail' && html`<${DetailSheet} key=${sheet.id} ctx=${ctx} id=${sheet.id} onClose=${close} />`}
    ${sheet && sheet.k === 'activity' && html`<${ActivitySheet} ctx=${ctx} onClose=${close} />`}
    ${sheet && sheet.k === 'reveal' && html`<${RevealSheet} ctx=${ctx} onClose=${close} />`}
    ${dlg && html`<div class="veil" style="z-index:70;align-items:center" onClick=${e => e.target === e.currentTarget && setDlg(null)}><div class="dialog">${dlg.img && html`<img src=${dlg.img} alt="" />`}<p>${dlg.text}</p>
      <div class="two">${dlg.onOk && html`<button class="btn ghost sm2" style="width:100%" onClick=${() => setDlg(null)}>取消</button>`}<button class="btn sm2" style=${'width:100%' + (dlg.onOk ? '' : ';grid-column:1/-1')} onClick=${() => { const f = dlg.onOk; setDlg(null); f && f(); }}>${dlg.ok || '好'}</button></div></div></div>`}
    ${menu && html`<div class="veil" style="z-index:60" onClick=${() => setMenu(false)}><div class="sheet" onClick=${e => e.stopPropagation()}><div class="sheet-h"><button onClick=${() => setMenu(false)}>關閉</button><h2>要記什麼？</h2><button aria-hidden="true"></button></div>
      <div class="sheet-b"><div class="list">${[['draft', 'camera', 'c-other', '先拍起來，晚上再分', '拍下收據先收著'], ['add', 'food', 'c-food', '記一筆分帳', '剛結帳、幫人先付'], ['fundOut', 'fund', 'c-fund', '公費請款', '門票、計程車、一起煮飯'], ['transfer', 'tr', 'c-tr', '還錢・收錢', '私下把錢給了誰'], ['personal', 'shop', 'c-shop', '個人花費', '自己的，不用分'], ['tax', 'coin', 'c-fund', '退稅收據', '免稅收據拍照備份']].map(([k, ic, c, t, d]) => html`<button class="item" key=${k} onClick=${() => { setMenu(false); setSheet({ k }); }}><div class=${'ico ' + c}><${Ico} n=${ic} /></div><div class="grow"><div class="t">${t}</div><div class="s">${d}</div></div><span class="chev">›</span></button>`)}</div></div></div></div>`}
    ${toast && html`<div class=${'toast' + (toast.undo ? ' act' : '') + (toast.say ? ' talk' : '')} role="status" key=${toast.text + toast.say}>${toast.img && html`<img src=${toast.img} alt="" />`}<div class="tt"><b>${toast.text}${toast.fresh && html`<em class="newtag">NEW</em>`}</b>${toast.say && html`<span>「${toast.say}」</span>`}</div>${toast.undo && html`<button onClick=${toast.undo}>復原</button>`}
      ${toast.again && html`<button class="againbtn" onClick=${toast.again}>＋ 再記一筆</button>`}
      ${toast.story && html`<button class="storybtn" onClick=${() => { setSheet({ k: 'col', focus: toast.story[0] }); setToastRaw(null); }}>✨ 抽到${toast.story[4] ? '人物卡' : '劇情卡'}「${toast.story[2]}」　看劇情 ›</button>`}
      ${toast.ach && html`<button class="storybtn" onClick=${() => { setSheet({ k: 'col', tab: 'ach' }); setToastRaw(null); }}>🏅 ${toast.ach}　去看看 ›</button>`}</div>`}`;
}
render(html`<${App} />`, document.getElementById('app'));

// 離線快取：註冊 service worker，並把這一版用到的檔案和貼圖先存起來
if ('serviceWorker' in navigator && location.protocol !== 'file:') window.addEventListener('load', () => {
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(reg => {
    const urls = [...new Set([...performance.getEntriesByType('resource').map(r => r.name).filter(u => u.startsWith(location.origin) && !u.endsWith('sw.js')), ...Object.values(STK).map(u => new URL(u, location.href).href)])];
    setTimeout(() => reg.active && reg.active.postMessage({ urls, v: new URL(import.meta.url).searchParams.get('v') }), 1500);
  }).catch(() => {});
});

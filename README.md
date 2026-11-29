# 你還願意還錢嗎？

日本出團記帳本。出品 **KTeystoneWorks**・設計 **柯騰**。
純靜態網頁（不用安裝、不用密碼），放上 GitHub Pages 後，把網址貼到 LINE 群組，點開就能記。

## 一、放上 GitHub（約 3 分鐘）

1. 在 GitHub 建一個新的 repository（例如 `huan-qian`），設為 Public。
2. 把這個資料夾裡**所有檔案**上傳到 repository 根目錄（`index.html` 要在最外層）。
3. Settings → Pages → Source 選 `Deploy from a branch`，Branch 選 `main` / `/ (root)` → Save。
4. 一兩分鐘後網址會是 `https://你的帳號.github.io/huan-qian/`，貼到 LINE 群組即可。

> 這時候是「單機試用模式」：每個人只看得到自己手機記的帳。要全員同一本帳，請做第二步。

## 二、開啟全員同步（約 5 分鐘，免費）

資料放在 Firebase Realtime Database（Google 的免費方案就夠用）。

1. 到 <https://console.firebase.google.com> 用 Google 帳號登入 → 新增專案（名稱隨意，Analytics 可關）。
2. 左側「建構 Build」→ **Realtime Database** → 建立資料庫 → 位置選 **新加坡 (asia-southeast1)** → 以鎖定模式啟動。
3. 切到「規則 Rules」分頁，整段換成下面這樣後按「發布」：

   ```json
   {
     "rules": {
       "trips": {
         "japan-2026": { ".read": true, ".write": true }
       }
     }
   }
   ```

4. 回「資料 Data」分頁，複製最上面的資料庫網址
   （長得像 `https://xxxx-default-rtdb.asia-southeast1.firebasedatabase.app`）。
5. 打開 `js/config.js`，把網址貼進 `dbUrl: ''` 的引號裡，存檔、上傳到 GitHub。

完成後首頁上方那條「單機試用中」會消失，「我的」頁最下面會顯示「已連線，全員同步中」。
建議先用兩支手機各記一筆，確認彼此看得到再公告給大家。

**關於安全性**：依需求這本帳不設密碼，所以「知道網址的人都能看、能記」。
請只把網址貼在團內群組；所有新增、修改、刪除都會留在「活動紀錄」。

## 三、想改的東西都在 `js/config.js`

| 想改什麼 | 改哪裡 |
| --- | --- |
| 名字打錯 | `people` 裡的 `name`（`id` 不要動） |
| 匯率 | `rate`（目前鎖定 2026/11/29：1 日圓 = 0.2068 台幣）與 `rateDate` |
| 開一本全新的帳 | `tripId` 換一個名字（Firebase 規則裡的 `japan-2026` 也要跟著換） |
| 日本常見費用的圖片卡 | `CATS` |

## 四、帳是怎麼算的

- 全部以**日幣**為準，內部用整數計算；台幣輸入會在輸入當下依鎖定匯率換成整數日圓，整本帳不會有小數。
- **記一筆分帳**：買了什麼 → 誰有份 → 誰付錢（一個人先付／分開付、A 幫 B 先出／用公費）。
- **誰結帳誰記**，其他有關的人按「確認」；不對就按「有異議」，由記錄人修改。確認綁定當下那一版，帳一改就要重新確認。
- **公費**：發起收公費（每人多少、誰保管）→ 誰繳了就打勾 → 全員的花費由先墊的人「請款」→ 管理人按「已發款」。
- **旅途中**只顯示互相墊的錢（不含公費）；回國前按**大清算**，把私帳和沒花完的公費一次抵銷成最少筆數的轉帳清單，清單定案後付一筆不會影響其他行。
- **個人區**（我的）：個人花費（可寫備註、附照片）與代辦清單，不進分帳。
- 想驗算：`node tests/calc.test.mjs`（20 項，含亂數壓力測試）。

資料位置：帳本在 `trips/<tripId>/main`，照片在 `trips/<tripId>/blobs`，都在同一條 Firebase 規則底下。

## 檔案

```
index.html            入口
css/app.css           樣式（品牌色：石板藍、深海軍藍、燻火橙、砂岩米、石灰白）
js/config.js          ★ 名單、匯率、雲端網址、費用預設
js/calc.js            計算核心（純函式）
js/store.js           同步層（本機快取＋離線待送匣＋雲端即時串流）
js/avatars.js         20 位成員的線條大頭貼
js/icons.js           線條圖示
js/app.js             介面
assets/stickers/      吉祥物貼圖（27 張）
tests/calc.test.mjs   計算測試
```

## 五、通關密碼（v19 起）

進網站要先輸入密碼，同一支手機只問一次。密碼不寫在程式裡，也不放在這個儲存庫：
App 把密碼換算成一串代號，資料就放在 `trips/<代號>` 底下，不知道密碼就找不到資料在哪。

目前的 Firebase 規則（取代上面第二節的舊規則）：

```json
{ "rules": { "trips": { "$k": {
  ".read": "data.child('ok').val() === true",
  "main": {
    "entries": { "$id": { ".write": "root.child('trips').child($k).child('ok').val() === true && newData.exists()" } },
    "logs":    { "$id": { ".write": "root.child('trips').child($k).child('ok').val() === true && newData.exists()" } },
    "meta":    { "$m":  { ".write": "root.child('trips').child($k).child('ok').val() === true" } }
  },
  "blobs": { "$id": { ".write": "root.child('trips').child($k).child('ok').val() === true && newData.exists()",
                      ".validate": "newData.isString() && newData.val().length < 600000" } }
} } } }
```

- 不能列出所有帳本、不能讀舊路徑；只有 `ok` 為 true 的帳本可以讀寫。
- 帳只能一筆一筆改，不能整本或整批清掉；單筆也不能真的刪除（App 的「刪除」是做記號，可以復原）。
- 要換密碼：在 Firebase 後台把舊代號的 `ok` 刪掉、用新密碼的代號建一個 `ok: true`（資料要一併搬過去）。

# 伺服器登入函式 hrLogin、hrCheck

依據：ai-skills-hub `projects/P16/LOGIN_PLAN.md`（Tim 2027-01-02 核准）。全系統共用這一套，財會的 hmLogin 不部署。
2027-01-02 已部署版本 `c27a3018`。`functions/` 之後有修改，須經 P16 重新審查與 Tim 核准才部署。

## hrLogin：登入
- 輸入：`{ user, pass, env, sys }`。`env` 為 `prod`（預設）或 `dev`；`sys` 可不填，填了會一併檢查該系統權限（`fd` 財會、`hr` 人資、`erp` 生管、`pos` POS、`app` 員工APP）。
- 輸出：`token` 與下表欄位，不含密碼。
- 支援新格式（`hm2$`）與舊格式（`hm$`）密碼；未雜湊的密碼一律拒絕。
- 員工資料的離職日已過即拒絕，即使帳號沒有停用；當天仍可登入，以台灣日期判斷。`boss` 主帳號除外。沒有綁定員工或查無員工資料的帳號，無法以離職日判斷。
- 同一帳號連續錯 5 次，鎖定 15 分鐘。計次與判斷在同一個交易內完成。密碼正確但沒有該系統權限，不計入錯誤次數。

| 通行證欄位 | 意義 | 來源 |
|---|---|---|
| `hrRole`、`role` | 角色（內容相同；前者為人資原有欄位，後者相容財會程式） | 人資帳號 |
| `store` | 門市 | 員工資料，沒有時用帳號資料 |
| `fd`、`hr`、`erp`、`pos` | 可否進入各系統 | 人資帳號的 `access`；老闆一律可，未設定一律不可 |
| `fdCost` | 可否查看財會成本 | 同上 |
| `app` | 可否使用員工APP | 未停用即可 |
| `empId`、`user`、`env` | 員工編號、帳號（小寫）、環境 | 人資帳號 |

## hrCheck：登入後確認帳號狀態
- 輸入：`{ sys }`，可不填。須先以 hrLogin 的通行證登入。
- `{ active: true, ... }`：帳號有效，附目前的權限與門市。
- `{ active: false, reason: 'disabled' }`：帳號已停用、刪除或離職日已過，同時撤銷登入。
- `{ active: false, reason: 'no_access' }`：沒有該系統權限，不撤銷登入，其他系統照常使用（hmCheck 原本會一併撤銷）。
- 帳號資料為空時回報錯誤，不當成停用。

## 測試
需要 Java 21 以上。只使用本機模擬器與虛構資料，不連正式專案。

```
cd functions && npm ci
cd ../functions-test && npm ci && npm test
```

模擬器設定在 `firebase.test.json`，與部署用的 `firebase.json` 分開，測試規則不會被部署。

## 部署（Tim 核准後才做，約 10 分鐘，不需要金鑰）
1. 用專案擁有者的 Google 帳號打開 https://shell.cloud.google.com
2. 貼上：
   ```
   D=$(mktemp -d) && git clone -q https://github.com/haoting1205/haomin-hr "$D" && bash "$D/functions/deploy.sh"
   ```
3. 跳出授權視窗按「授權」，最後看到「✅ 部署完成」就完成
4. 登入一次人資系統；Firestore 的 `auth_log` 最新一筆為 `ok: true`，表示通行證簽發正常

部署檢查會在 `auth_log`、`auth_lockouts` 各留下一筆 `deploycheck` 開頭的測試紀錄。

回頭路：Firebase 主控台 → Functions → 刪除 hrLogin、hrCheck。人資系統會自動退回原本的登入方式。

## 各系統接上前須知
- 人資目前沒有設定 `access` 的畫面。沒有設定的店長，通行證上人資、生管等權限都是 `false`；各系統改看通行證之前，須先補上設定。
- 權限變更後，舊通行證的內容不會自動更新，須以 hrCheck 的回覆為準，或重新登入。已簽發的通行證最長約一小時內仍有效。
- 資料庫規則必須同時檢查 `env == 'prod'`，不可只看權限欄位；測試區的通行證也帶有相同欄位。
- 所有系統放在同一個網址下，瀏覽器會共用登入狀態：任何一套重新匿名登入，都會換掉通行證，須逐套修改。
- `auth_log`、`auth_lockouts` 在收緊規則時，須改為只有伺服器可以讀寫。

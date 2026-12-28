# 伺服器登入函式 hrLogin（升級計畫 G1-a）

## 這是什麼
在 Google 伺服器上檢查帳號密碼，成功後發一張寫著角色、員工編號的通行證。
G1-a 階段只是「多拿一張通行證」，沒部署也不影響人資系統運作。

## 部署（Tim 做，約 10 分鐘，不需要金鑰）
1. 用專案擁有者的 Google 帳號打開 https://shell.cloud.google.com
2. 貼上：
   ```
   git clone https://github.com/haoting1205/haomin-hr && bash haomin-hr/functions/deploy.sh
   ```
3. 跳出授權視窗按「授權」，最後看到 ✅ 就完成

## 測試
`cd functions && npm ci && npm test`（不需連線，用假資料庫）

## 回頭路
Firebase 主控台 → Functions → 刪除 hrLogin。人資系統會自動退回原本的登入方式。

## 已知事項（G1-c 要處理）
- 重新整理會弄丟通行證：G1-b 已在測試版修正，驗證後再套用到正式版。
- 所有系統放在同一個網址下，瀏覽器會共用登入狀態：任何一套系統重新匿名登入，都會換掉通行證 → G1-c 前每套都要改。
- `auth_log`、`auth_lockouts` 目前在萬用規則下可被任何已登入者讀寫 → G1-c 規則要改為只有伺服器可寫。

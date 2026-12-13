# 伺服器登入函式 hrLogin（升級計畫 G1-a）

## 這是什麼
在 Google 伺服器上檢查帳號密碼，成功後發一張寫著角色、員工編號的通行證。
G1-a 階段只是「多拿一張通行證」，沒部署也不影響人資系統運作。

## 一次性設定（Tim 做，約 15 分鐘，Claude 會在對話中一步步帶）
1. Google Cloud Console → IAM 與管理 → 服務帳戶 → 建立「github-deploy」，給予角色：
   Firebase 管理員、Cloud Functions 管理員、Cloud Run 管理員、服務帳戶使用者、
   Cloud Build 編輯者、Artifact Registry 管理員
2. 該服務帳戶 → 金鑰 → 新增金鑰（JSON）→ 下載
3. GitHub haomin-hr → Settings → Secrets and variables → Actions → New repository secret
   名稱 `FIREBASE_DEPLOY_KEY`，內容貼上整個 JSON → 存檔後**刪除電腦上的 JSON 檔**
4. IAM → 找到「Compute Engine 預設服務帳戶」→ 加上角色「服務帳戶權杖建立者」
   （函式發通行證需要）

## 部署
GitHub → Actions → 「伺服器函式」→ Run workflow → 輸入 `yes`。

## 測試
`cd functions && npm ci && npm test`（不需連線，用假資料庫）

## 回頭路
Firebase 主控台 → Functions → 刪除 hrLogin。人資系統會自動退回原本的登入方式。

## 已知事項（G1-c 要處理）
- 人資系統每次重新整理會先匿名登入，會把通行證換掉 → G1-c 前要改成「已有通行證就不匿名」。
- `auth_log`、`auth_lockouts` 目前在萬用規則下可被任何已登入者讀寫 → G1-c 規則要改為只有伺服器可寫。

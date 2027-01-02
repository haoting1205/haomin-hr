#!/usr/bin/env bash
# 部署伺服器登入 hrLogin 與 hrCheck。在 Google Cloud Shell 執行：bash functions/deploy.sh
# 用你自己的 Google 帳號部署，不需要建立或下載任何金鑰。
set -euo pipefail
P=haomin-system
cd "$(dirname "$0")"

echo "① 確認帳號與專案"
gcloud config set project "$P" --quiet
NUM=$(gcloud projects describe "$P" --format='value(projectNumber)')
SA="${NUM}-compute@developer.gserviceaccount.com"

echo "② 安裝套件並確認程式可載入（完整測試在 GitHub 的 PR 上執行）"
npm ci --ignore-scripts --no-audit --no-fund
node -e "const f=require('./index.js');if(!f.hrLogin||!f.hrCheck)process.exit(1)"

echo "③ 開啟需要的 Google 服務"
gcloud services enable cloudfunctions.googleapis.com run.googleapis.com cloudbuild.googleapis.com \
  artifactregistry.googleapis.com iamcredentials.googleapis.com compute.googleapis.com \
  firebaseextensions.googleapis.com --project "$P"

ROLES=$(gcloud projects get-iam-policy "$P" --flatten='bindings[].members' \
  --filter="bindings.members:serviceAccount:$SA" --format='value(bindings.role)')
if ! echo "$ROLES" | grep -qxE 'roles/(editor|owner)'; then
  echo "❌ 尚未部署：函式的執行帳戶沒有讀寫資料庫的權限。請把下面這行貼給 Claude："; echo "roles: ${ROLES:-無}"; exit 1
fi

echo "④ 讓登入函式可以簽發通行證（只能用它自己的身分簽）"
gcloud iam service-accounts add-iam-policy-binding "$SA" --project "$P" \
  --member="serviceAccount:$SA" --role=roles/iam.serviceAccountTokenCreator --quiet >/dev/null

# --force：自動設定舊映像檔的清理期限。沒有它，首次部署會在成功後仍回報錯誤而中斷
echo "⑤ 部署（只部署 hrLogin、hrCheck，不會動資料庫規則，也不會動其他系統）"
(cd .. && npx --yes firebase-tools@15.40.0 deploy --only functions:hr --project "$P" --non-interactive --force)

echo "⑥ 檢查有沒有正常運作（送空白資料與不存在的帳號，都應該被拒絕）"
sleep 5
check() {   # 說明、函式名稱、送出的資料、預期的拒絕代碼
  local R
  R=$(curl -sS -m 30 -X POST -H 'Content-Type: application/json' -d "$3" \
    "https://asia-east1-${P}.cloudfunctions.net/$2" || true)
  if echo "$R" | grep -q "\"$4\""; then
    echo "✅ $1"
  else
    echo "❌ $1：回應不正常，請把下面這行貼給 Claude："; echo "$R" | head -c 600; exit 1
  fi
}
check "hrLogin 已啟動" hrLogin '{"data":{}}' INVALID_ARGUMENT
check "hrCheck 已啟動" hrCheck '{"data":{}}' UNAUTHENTICATED
check "hrLogin 可讀寫資料庫" hrLogin "{\"data\":{\"user\":\"deploycheck$(date +%s)\",\"pass\":\"x\"}}" UNAUTHENTICATED
echo "✅ 部署完成。請再登入一次人資系統，確認可以正常使用"

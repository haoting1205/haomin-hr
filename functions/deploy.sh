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

echo "④ 讓登入函式可以簽發通行證（只能用它自己的身分簽）"
gcloud iam service-accounts add-iam-policy-binding "$SA" --project "$P" \
  --member="serviceAccount:$SA" --role=roles/iam.serviceAccountTokenCreator --quiet >/dev/null

echo "⑤ 部署（只部署 hrLogin、hrCheck，不會動資料庫規則，也不會動其他系統）"
(cd .. && npx --yes firebase-tools@15.40.0 deploy --only functions:hr --project "$P" --non-interactive)

echo "⑥ 檢查有沒有正常運作（送空白資料，兩個函式都應該拒絕）"
sleep 5
check() {   # 函式名稱、預期的拒絕代碼
  local R
  R=$(curl -sS -m 30 -X POST -H 'Content-Type: application/json' -d '{"data":{}}' \
    "https://asia-east1-${P}.cloudfunctions.net/$1" || true)
  if echo "$R" | grep -q "$2"; then
    echo "✅ $1 正常運作"
  else
    echo "❌ $1 部署了但回應不正常，請把下面這行貼給 Claude："; echo "$R" | head -c 600; exit 1
  fi
}
check hrLogin INVALID_ARGUMENT
check hrCheck UNAUTHENTICATED

#!/usr/bin/env bash
# 部署伺服器登入 hrLogin。在 Google Cloud Shell 執行：bash functions/deploy.sh
# 用你自己的 Google 帳號部署，不需要建立或下載任何金鑰。
set -euo pipefail
P=haomin-system
cd "$(dirname "$0")"

echo "① 確認帳號與專案"
gcloud config set project "$P" --quiet
NUM=$(gcloud projects describe "$P" --format='value(projectNumber)')
SA="${NUM}-compute@developer.gserviceaccount.com"

echo "② 跑測試（用假資料，不連線）"
npm ci --ignore-scripts --no-audit --no-fund
npm test

echo "③ 開啟需要的 Google 服務"
gcloud services enable cloudfunctions.googleapis.com run.googleapis.com cloudbuild.googleapis.com \
  artifactregistry.googleapis.com iamcredentials.googleapis.com compute.googleapis.com \
  firebaseextensions.googleapis.com --project "$P"

echo "④ 讓登入函式可以簽發通行證（只能用它自己的身分簽）"
gcloud iam service-accounts add-iam-policy-binding "$SA" --project "$P" \
  --member="serviceAccount:$SA" --role=roles/iam.serviceAccountTokenCreator --quiet >/dev/null

echo "⑤ 部署（只部署 hrLogin，不會動資料庫規則，也不會動其他系統）"
(cd .. && npx --yes firebase-tools@15.40.0 deploy --only functions:hr --project "$P" --non-interactive)

echo "⑥ 檢查有沒有正常運作（送空白帳密，應該被拒絕）"
sleep 5
R=$(curl -sS -m 30 -X POST -H 'Content-Type: application/json' -d '{"data":{}}' \
  "https://asia-east1-${P}.cloudfunctions.net/hrLogin" || true)
if echo "$R" | grep -q INVALID_ARGUMENT; then
  echo "✅ 部署成功，登入函式正常運作"
else
  echo "❌ 部署了但回應不正常，請把下面這行貼給 Claude："; echo "$R" | head -c 600; exit 1
fi

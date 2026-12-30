#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

GUARD_SCRIPT="$(cd .. && pwd)/_shared_infra/secret_privacy_guard.py"
if [ ! -f "$GUARD_SCRIPT" ]; then
  echo "ERROR: secret_privacy_guard.py not found" >&2
  exit 1
fi

# 公開前 機密・個人情報自動ブロック（API 0円）
python3 "$GUARD_SCRIPT" --mode publish-web --path "$(pwd)"

COMMIT_MSG="${1:-Update tenshoku simulator}"

if [ -n "$(git status --porcelain)" ]; then
  git add -A
  git commit -m "$COMMIT_MSG"
fi

git push origin main

SITE_URL="https://real-guide-hub.github.io/tenshoku-simulator/"
HTTP_CODE="$(curl -sS -o /dev/null -w "%{http_code}" "$SITE_URL" || true)"
echo "OK: pushed to main (live HTTP ${HTTP_CODE}: ${SITE_URL})"

#!/bin/bash
# Run in a disposable checkout so a refresh can never stage local work.
set -euo pipefail
export GIT_TERMINAL_PROMPT=0
refresh_dir="$(mktemp -d)"
trap 'rm -rf "$refresh_dir"' EXIT
date
git clone --quiet --depth=1 --branch main https://github.com/DiogenesofAthens/stattrack.git "$refresh_dir"
cd "$refresh_dir"
npm ci --no-audit --no-fund
node scripts/snapshot/refresh.ts
git add data/captures public/data
if git diff --cached --quiet; then exit 0; fi
npm test
npm run build
git commit -m "Refresh NBA scoring leaders and game logs"
git push origin HEAD:main

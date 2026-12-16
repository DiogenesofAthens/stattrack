#!/bin/bash
# Run in a disposable checkout so a refresh can never stage local work.
#
# launchd runs a missed 06:23 start as soon as the Mac wakes, often before the network is
# back (Dec 15: ERR_NETWORK_CHANGED; Dec 16: npm took 5 minutes and nba.com timed out).
# So: wait for the network, retry each network step, and post a notification if the run
# still fails, since the log is the only other place a failure shows.
set -euo pipefail
export GIT_TERMINAL_PROMPT=0
work="$(mktemp -d)"
finish() {
  local rc=$?
  rm -rf "$work"
  if [ "$rc" -ne 0 ]; then
    osascript -e 'display notification "See ~/Library/Logs/StatTrack-refresh.log" with title "StatTrack refresh failed"' || true
  fi
  exit "$rc"
}
trap finish EXIT
date

# Up to 20 minutes for GitHub and NBA.com to answer. Any HTTP status counts: NBA.com
# answers curl with 403, which still proves the network is up.
for i in $(seq 1 40); do
  if curl -sI --max-time 10 -o /dev/null https://github.com && curl -sI --max-time 15 -o /dev/null https://www.nba.com/; then
    break
  fi
  if [ "$i" -eq 40 ]; then echo "Network not reachable after 20 minutes"; exit 1; fi
  sleep 30
done

# Three tries: 2 minutes, then 5 minutes apart.
retry() {
  local n
  for n in 1 2 3; do
    "$@" && return 0
    if [ "$n" -eq 3 ]; then return 1; fi
    echo "Attempt $n failed: $*. Retrying."
    sleep $((n == 1 ? 120 : 300))
  done
}

clone() {
  rm -rf "$work/repo"
  git clone --quiet --depth=1 --branch main https://github.com/DiogenesofAthens/stattrack.git "$work/repo"
}

retry clone
cd "$work/repo"
retry npm ci --no-audit --no-fund
retry node scripts/snapshot/refresh.ts
git add data/captures public/data
if git diff --cached --quiet; then exit 0; fi
npm test
npm run build
git commit -m "Refresh NBA scoring leaders and game logs"
retry git push origin HEAD:main

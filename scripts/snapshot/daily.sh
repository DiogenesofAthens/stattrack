#!/bin/bash
# Run in a disposable checkout so a refresh can never stage local work.
#
# launchd starts this every 30 minutes; it refreshes once a day, the first time after 06:00
# Central that the Mac is fully awake. A closed Mac on battery wakes for a few seconds at a time
# ("dark wake"), and launchd runs missed jobs then. The Dec 15 and 16 runs started in a dark wake
# at 06:28-06:29, froze when the Mac went back to sleep 2-9 seconds later, and failed on a changed
# network and a timeout.
set -euo pipefail
export GIT_TERMINAL_PROMPT=0
state="$HOME/Library/Application Support/StatTrack"
today="$(TZ=America/Chicago date +%F)"
hour="$(TZ=America/Chicago date +%H)"

# Quiet exits: done today, before last night's games are final, or the Mac isn't fully awake
# (a dark wake has no Graphics capability).
if [ "$(cat "$state/last-success" 2>/dev/null)" = "$today" ]; then exit 0; fi
if [ "$((10#$hour))" -lt 6 ]; then exit 0; fi
if ! pmset -g systemstate | grep -q Graphics; then exit 0; fi

# At most three runs a day, so a bad day stops after three notifications.
day="" tries=0
read -r day tries 2>/dev/null < "$state/attempts" || true
if [ "$day" != "$today" ]; then tries=0; fi
if [ "$tries" -ge 3 ]; then exit 0; fi
tries=$((tries + 1))
mkdir -p "$state"
echo "$today $tries" > "$state/attempts"

# Keep the Mac from idling to sleep until this script exits.
caffeinate -i -w $$ &

work="$(mktemp -d)"
finish() {
  local rc=$?
  rm -rf "$work"
  if [ "$rc" -eq 0 ]; then
    echo "$today" > "$state/last-success"
  else
    osascript -e "display notification \"Run $tries of 3 today. See ~/Library/Logs/StatTrack-refresh.log\" with title \"StatTrack refresh failed\"" || true
  fi
  exit "$rc"
}
trap finish EXIT
echo "$(date) (run $tries of 3 today)"

# Up to 5 minutes for GitHub and NBA.com to answer; a later run tries again. Any HTTP status
# counts: NBA.com answers curl with 403, which still proves the network is up.
for i in $(seq 1 10); do
  if curl -sI --max-time 10 -o /dev/null https://github.com && curl -sI --max-time 15 -o /dev/null https://www.nba.com/; then
    break
  fi
  if [ "$i" -eq 10 ]; then echo "Network not reachable after 5 minutes"; exit 1; fi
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

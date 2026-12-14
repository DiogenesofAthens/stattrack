// Captures the current season's top scorers and their game logs from NBA.com.
//
// stats.nba.com blocks scripted requests (nba_api, curl with browser headers
// and curl_cffi all get an Akamai block page), so this runs in a real browser
// tab on https://www.nba.com/stats/leaders: paste it into the DevTools
// console, or run it with Claude in Chrome. It makes 11 requests, half a
// second apart.
//
// It resolves to { sha256, text } and also keeps that object in
// window.stattrackCapture. README.md ("Refreshing the data") has the steps
// that save `text` to data/captures/ and check it against `sha256`.
(async () => {
  const TOP_N = 10;
  const SEASON_TYPE = "Regular Season";
  const LEADER_COLUMNS = ["PLAYER_ID", "RANK", "PLAYER", "TEAM", "GP", "PTS", "REB", "AST", "FG_PCT", "FG3_PCT", "FT_PCT"];
  const GAME_COLUMNS = ["GAME_DATE", "MATCHUP", "WL", "PTS"];

  // Seasons start in October: Oct 2026 to Sep 2027 is "2026-27".
  const now = new Date();
  const startYear = now.getMonth() >= 9 ? now.getFullYear() : now.getFullYear() - 1;
  const SEASON = `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;

  const query = (o) => new URLSearchParams(o).toString();
  const get = async (url) => {
    const res = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return res.json();
  };
  const pick = (set, columns, limit) => {
    const idx = columns.map((c) => {
      const i = set.headers.indexOf(c);
      if (i < 0) throw new Error(`NBA.com result set ${set.name} has no ${c} column`);
      return i;
    });
    const rows = limit ? set.rowSet.slice(0, limit) : set.rowSet;
    return { headers: columns, rows: rows.map((r) => idx.map((i) => r[i])) };
  };

  const base = "https://stats.nba.com/stats";
  const leadersJson = await get(
    `${base}/leagueleaders?${query({
      ActiveFlag: "", LeagueID: "00", PerMode: "PerGame", Scope: "S",
      Season: SEASON, SeasonType: SEASON_TYPE, StatCategory: "PTS",
    })}`
  );
  const leaders = pick(leadersJson.resultSet, LEADER_COLUMNS, TOP_N);

  const game_logs = {};
  for (const row of leaders.rows) {
    await new Promise((r) => setTimeout(r, 500));
    const id = row[0];
    const log = await get(
      `${base}/playergamelog?${query({
        DateFrom: "", DateTo: "", LeagueID: "00", PlayerID: String(id),
        Season: SEASON, SeasonType: SEASON_TYPE,
      })}`
    );
    game_logs[id] = pick(log.resultSets[0], GAME_COLUMNS);
  }

  const capture = {
    format: "stattrack-capture/1",
    source: "stats.nba.com",
    captured_at: now.toISOString(),
    season: SEASON,
    season_type: SEASON_TYPE,
    leaders,
    game_logs,
  };
  const text = JSON.stringify(capture, null, 2) + "\n";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  const sha256 = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  window.stattrackCapture = { sha256, text };
  return window.stattrackCapture;
})();

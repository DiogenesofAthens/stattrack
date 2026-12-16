import { chromium } from "playwright-core";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { buildSnapshot, checkConsistency, serializeSnapshot, TOP_N, type RawCapture } from "../../lib/snapshot.ts";

const browser = await chromium.launch({ channel: "chrome", headless: false });
async function capture(): Promise<RawCapture> {
  try {
    const page = await browser.newPage({ timezoneId: "America/New_York" });
    // 60 s, not the default 30: the daily run starts right after the Mac wakes, on a slow network.
    await page.goto("https://www.nba.com/stats/leaders", { waitUntil: "domcontentloaded", timeout: 60_000 });
    const script = readFileSync(new URL("./capture.js", import.meta.url), "utf8");
    const result = await page.evaluate<{ text: string; sha256: string }>(script);
    if (createHash("sha256").update(result.text).digest("hex") !== result.sha256) {
      throw new Error("Incomplete capture");
    }
    return JSON.parse(result.text);
  } finally {
    await browser.close();
  }
}

const raw = await capture();
const { snapshot, warnings } = buildSnapshot(raw);
checkConsistency(snapshot);
const players = snapshot.players.players;
if (new Set(players.map(p => p.player_id)).size !== TOP_N || warnings.length) {
  throw new Error(`Incomplete leaderboard or game logs. ${warnings.join(" ")}`);
}

const previous = JSON.parse(readFileSync("public/data/meta.json", "utf8"));
const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(raw.captured_at));
const newest = snapshot.meta.last_game_date;
if (!newest || newest < previous.last_game_date || newest > day || raw.captured_at < previous.captured_at) {
  throw new Error("Refusing stale or future data");
}

const files = serializeSnapshot(snapshot);
const changed = Object.entries(files).some(([name, text]) =>
  name !== "meta.json" && readFileSync(`public/data/${name}`, "utf8") !== text
);
if (changed) {
  writeFileSync(`data/captures/${day}.json`, JSON.stringify(raw, null, 2) + "\n");
  for (const [name, text] of Object.entries(files)) writeFileSync(`public/data/${name}`, text);
}
console.log(`${changed ? "Updated" : "Unchanged"} through ${newest}`);

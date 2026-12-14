// Builds public/data/*.json from a capture made with capture.js.
// Usage: npm run snapshot:build -- data/captures/<YYYY-MM-DD>.json
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildSnapshot, checkConsistency, serializeSnapshot, type RawCapture } from "../../lib/snapshot.ts";

const file = process.argv[2];
if (!file) {
  console.error("Usage: npm run snapshot:build -- data/captures/<YYYY-MM-DD>.json");
  process.exit(1);
}

const raw = JSON.parse(readFileSync(file, "utf8")) as RawCapture;
if (raw.format !== "stattrack-capture/1") {
  console.error(`${file} is not a stattrack-capture/1 file (format: ${JSON.stringify(raw.format)})`);
  process.exit(1);
}

const { snapshot, warnings } = buildSnapshot(raw);
checkConsistency(snapshot);

const outDir = join(import.meta.dirname, "../../public/data");
const files = serializeSnapshot(snapshot);
for (const [name, text] of Object.entries(files)) {
  writeFileSync(join(outDir, name), text);
}

for (const w of warnings) console.warn(`warning: ${w}`);
const { meta, insights } = snapshot;
const counts = insights.insights.reduce<Record<string, number>>((acc, i) => {
  acc[i.alert] = (acc[i.alert] ?? 0) + 1;
  return acc;
}, {});
console.log(
  `Wrote ${Object.keys(files).length} files to public/data: ${meta.season} ${meta.season_type}, ` +
    `games through ${meta.last_game_date}, alerts ${JSON.stringify(counts)}`
);

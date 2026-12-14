import test from "node:test";
import assert from "node:assert/strict";
import sheets from "../data/cap-2026-27.json" with { type: "json" };
import { type Team } from "./cap.ts";
import { compareSwap, expiringSwaps } from "./memphis.ts";

const teams: Team[] = sheets;
const memphis = teams.find(t => t.name === "Memphis Grizzlies")!;
const denver = teams.find(t => t.name === "Denver Nuggets")!;
const wells = memphis.players.find(p => p.name === "Jaylen Wells")!;
const johnson = denver.players.find(p => p.name === "Cameron Johnson")!;

test("Memphis loses the Jackson exception overnight and retains its signing exception holds", () => {
  const { before, after, dependsOnException } = compareSwap(memphis, wells, denver, johnson);
  assert.equal(before.date, "2027-02-03");
  assert.equal(before.home.incomingLimit, 29_122_920);
  assert.equal(before.blocked, false);
  assert.equal(before.home.delta, 20_766_229);
  assert.equal(before.home.delta, -before.away.delta);
  assert.equal(after.date, "2027-02-04");
  assert.equal(after.home.incomingLimit, 4_842_542);
  assert.equal(after.blocked, true);
  assert.deepEqual(after.away.problems, []);
  assert.equal(dependsOnException, true);
});

test("the exception allowance stops at the exact dollar without stacking outgoing salary", () => {
  const compare = (salary: number) => compareSwap(memphis, wells, denver, { ...johnson, salary });
  assert.equal(compare(29_122_920).before.blocked, false);
  assert.equal(compare(29_122_921).before.blocked, true);
  assert.equal(compare(4_842_542).after.blocked, false);
  assert.equal(compare(4_842_543).after.blocked, true);
});

test("shortlist excludes flagged or restricted contracts and swaps that work on both days", () => {
  const partner = {
    ...denver,
    players: [
      johnson,
      { ...johnson, eligible: "2027-02-04" },
      { ...johnson, kicker: "15%" },
      { ...johnson, review: "1-year veto" },
      ...Array.from({ length: 10 }, (_, i) => ({ name: `Small salary ${i}`, salary: 4_000_000 })),
    ],
  };
  assert.deepEqual(expiringSwaps(memphis, wells, [partner]), [{ partner, incoming: johnson }]);
  assert.deepEqual(expiringSwaps(memphis, memphis.players[0], [partner]), []);
});

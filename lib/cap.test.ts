import assert from "node:assert/strict";
import test from "node:test";
import sheets from "../data/cap-2026-27.json" with { type: "json" };
import { evaluate, expandedLimit, findSwaps, limits, type Team } from "./cap.ts";

const teams: Team[] = sheets;
const date = "2026-12-15";
const player = (salary: number) => ({ name: "Player", salary });
const base: Team = {
  name: "Test",
  players: Array.from({ length: 14 }, () => player(10_000_000)),
  cap: 180_000_000,
  apron: 180_000_000,
  tax: 180_000_000,
  hardCap: null,
  exceptions: [],
};

test("each cap sheet has a salary-ranked standard roster and consistent hard cap", () => {
  assert.equal(new Set(teams.map(t => t.name)).size, 30);
  for (const team of teams) {
    assert.ok([14, 15].includes(team.players.length));
    assert.ok(!team.hardCap || team.apron <= team.hardCap);
    const salaries = team.players.map(p => p.salary);
    assert.deepEqual(salaries, [...salaries].sort((a, b) => b - a));
    assert.ok(salaries.every(s => s > 0 && Number.isInteger(s)));
  }
});

test("expanded matching scales the middle band with the cap", () => {
  assert.equal(expandedLimit(2_000_000), 4_250_000);
  assert.equal(expandedLimit(12_000_000), 21_095_709);
  assert.equal(expandedLimit(40_000_000), 50_250_000);
});

test("taking back extra salary at the first apron is allowed through the last dollar", () => {
  const team = { ...base, apron: limits.first - 300_000 };
  const trade = (extra: number) => evaluate(team, [player(1_000_000)], [player(1_000_000 + extra)], date);
  assert.deepEqual(trade(300_000).problems, []);
  assert.equal(trade(300_000).hardCap, limits.first);
  assert.match(trade(300_001).problems.join(), /first apron/);
});

test("aggregation uses post-trade apron payroll and respects an existing hard cap", () => {
  const team = { ...base, apron: limits.second + 1_000_000 };
  const send = [player(5_000_000), player(5_000_000)];
  assert.deepEqual(evaluate(team, send, [player(9_000_000)], date).problems, []);
  assert.match(evaluate(team, send, [player(9_000_001)], date).problems.join(), /aggregated/);
  const capped = { ...team, hardCap: limits.second };
  assert.match(evaluate(capped, [player(10_000_000)], [player(9_500_000)], date).problems.join(), /hard cap/);
});

test("an exception expires after its last day and cannot stack with matching salary", () => {
  const team = { ...base, exceptions: [{ name: "Exception", expires: date, amount: 5_000_000 }] };
  const receive = [player(5_250_000)];
  assert.deepEqual(evaluate(team, [], receive, date).problems, []);
  assert.ok(evaluate(team, [], receive, "2026-12-16").problems.length);
  assert.ok(evaluate(team, [player(1_000_000)], [player(6_000_000)], date).problems.length);
});

test("trade eligibility changes on the listed date, consent still needs review", () => {
  const sent = [{ ...player(3_000_000), eligible: date, review: "1-year veto" }];
  assert.match(evaluate(base, sent, [], "2026-12-14").problems.join(), /restricted/);
  const result = evaluate(base, sent, [player(2_000_000)], date);
  assert.deepEqual(result.problems, []);
  assert.match(result.review.join(), /veto/);
});

test("Denver suggestions retain the top three and pass both sides of the salary screen", () => {
  const denver = teams.find(t => t.name === "Denver Nuggets")!;
  const swaps = findSwaps(teams, denver, "second", date);
  assert.ok(swaps.length);
  for (const { send, receive, other } of swaps) {
    assert.ok(denver.players.indexOf(send) >= 3);
    const a = evaluate(denver, [send], [receive], date);
    const b = evaluate(other, [receive], [send], date);
    assert.ok(a.apron < limits.second);
    assert.equal(a.delta, -b.delta);
    assert.deepEqual([...a.problems, ...b.problems, ...a.review, ...b.review], []);
  }
});

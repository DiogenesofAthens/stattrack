export const limits = {
  cap: 164_961_000,
  tax: 200_428_000,
  first: 209_015_000,
  second: 221_686_000,
};

export interface Contract {
  name: string;
  salary: number;
  eligible?: string;
  combine?: string;
  review?: string;
  kicker?: string;
}

export interface Team {
  name: string;
  cap: number; // Total allocations including holds
  signingExceptionHolds?: number; // Retained MLE and bi-annual balances outside the cap sheet total
  tax: number;
  apron: number;
  hardCap: number | null;
  players: Contract[];
  exceptions: { name: string; amount: number; expires: string }[];
}

export function salary(players: Contract[]) {
  return players.reduce((sum, player) => sum + player.salary, 0);
}

// Article VII §6(j)(1)(iv). The middle band scales from the 2023–24 cap.
export function expandedLimit(outgoing: number) {
  const allowance = 7_500_000 * limits.cap / 136_021_000;
  return Math.floor(Math.max(
    Math.min(2 * outgoing + 250_000, outgoing + allowance),
    1.25 * outgoing + 250_000
  ));
}

export function evaluate(team: Team, sent: Contract[], received: Contract[], date: string) {
  const outgoing = salary(sent);
  const incoming = salary(received);
  const delta = incoming - outgoing;
  const apron = team.apron + delta;
  const roster = team.players.length - sent.length + received.length;
  const problems: string[] = [];
  const review: string[] = [];
  const available = team.exceptions.filter(e => e.expires >= date);
  // Article VII §6(n). Retaining exceptions can extinguish apparent cap room.
  const holds = available.reduce((sum, e) => sum + e.amount, team.signingExceptionHolds ?? 0);
  const room = Math.max(0, limits.cap - team.cap - holds);
  const firstApronRoom = limits.first - team.apron;
  const roomLimit = room > 0 ? outgoing + room + 250_000 : 0;
  const expanded = outgoing ? expandedLimit(outgoing) : 0;
  // Receiving more than outgoing requires staying at or below the first apron.
  const matchingLimit = Math.max(outgoing, Math.min(
    Math.max(expanded, roomLimit), outgoing + firstApronRoom
  ));
  // §2(e), row F. Prior-season exceptions trigger a first-apron hard cap.
  // §6(j)(3). The $250k allowance only applies through the first apron.
  const exceptionLimits = available.map(e => {
    const belowFirst = Math.min(e.amount + 250_000, outgoing + firstApronRoom);
    const aboveFirst = e.expires < "2027-07-01" ? 0 : e.amount;
    return { ...e, limit: Math.max(belowFirst, aboveFirst) };
  });
  const incomingLimit = Math.min(
    Math.max(matchingLimit, ...exceptionLimits.map(e => e.limit)),
    team.hardCap ? outgoing + team.hardCap - team.apron : Infinity
  );
  const exception = incoming > matchingLimit
    ? exceptionLimits.sort((a, b) => b.expires.localeCompare(a.expires)).find(e => incoming <= e.limit)
    : undefined;
  const aggregate = sent.length > 1 && incoming > 0 && !exception && incoming > roomLimit;
  const expandedMatch = incoming > outgoing + 250_000 && incoming > roomLimit && incoming <= matchingLimit;
  let method = incoming ? "Standard match" : "No incoming salary";
  if (incoming > matchingLimit && !exception) {
    problems.push(apron > limits.first
      ? "Above the first apron, incoming salary cannot exceed outgoing salary."
      : "Incoming salary exceeds the matching limit and available exceptions.");
  } else if (exception) {
    method = `Trade exception · ${exception.name}`;
  } else if (expandedMatch) {
    method = "Expanded match";
  } else if (incoming && incoming <= roomLimit) {
    method = "Cap room";
  } else if (aggregate) {
    method = "Aggregated match";
  }

  const triggersFirst = expandedMatch || (exception && exception.expires < "2027-07-01");
  if (triggersFirst && team.hardCap === limits.second) {
    review.push("Check for prior taxpayer mid-level use before triggering the first apron hard cap.");
  }
  const hardCap = triggersFirst ? limits.first : (team.hardCap ?? (aggregate ? limits.second : null));
  if (team.hardCap && apron > team.hardCap) problems.push("The trade exceeds the existing hard cap.");
  if (aggregate && apron > limits.second) {
    problems.push("Salaries cannot be aggregated above the second apron.");
  }
  if (roster > 15) problems.push("Clear a standard roster spot before this trade.");
  if (roster < 14) review.push("Check the minimum roster and the time allowed to refill it.");
  for (const player of sent) {
    if (player.eligible && date < player.eligible) problems.push(`${player.name} is restricted until ${player.eligible}.`);
    if (aggregate && player.combine && date < player.combine) {
      problems.push(`${player.name} cannot be aggregated until ${player.combine}.`);
    }
    if (player.review) review.push(`${player.name} · ${player.review}`);
    if (player.kicker) review.push(`${player.name} · verify ${player.kicker} trade bonus`);
  }
  return { outgoing, incoming, delta, apron, roster, matchingLimit, incomingLimit, exception, method, problems, review, available, hardCap };
}

export type Goal = "tax" | "first" | "second";

// Search both sides of a straight swap, keeping the three highest salaries.
export function findSwaps(teams: Team[], team: Team, goal: Goal, date: string) {
  const results = [];
  const current = goal === "tax" ? team.tax : team.apron;
  for (const other of teams) {
    if (other.name === team.name) continue;
    for (const send of team.players.slice(3)) {
      for (const receive of other.players) {
        const savings = send.salary - receive.salary;
        if (savings <= 0 || current - savings >= limits[goal]) continue;
        const a = evaluate(team, [send], [receive], date);
        const b = evaluate(other, [receive], [send], date);
        if (a.problems.length || b.problems.length || a.review.length || b.review.length) continue;
        results.push({ other, send, receive, savings });
      }
    }
  }
  return results.sort((a, b) => a.savings - b.savings).slice(0, 3);
}

import { evaluate, type Contract, type Team } from "./cap.ts";

export function exceptionWindow(memphis: Team) {
  const exception = memphis.exceptions.find(e => e.name === "Jaren Jackson Jr.");
  if (!exception) throw new Error("Memphis sheet is missing the Jackson trade exception");
  const next = new Date(exception.expires);
  next.setUTCDate(next.getUTCDate() + 1);
  return { exception, lastDay: exception.expires, nextDay: next.toISOString().slice(0, 10) };
}

export function compareSwap(memphis: Team, outgoing: Contract, partner: Team, incoming: Contract) {
  const { exception, lastDay, nextDay } = exceptionWindow(memphis);
  function screen(date: string) {
    const home = evaluate(memphis, [outgoing], [incoming], date);
    const away = evaluate(partner, [incoming], [outgoing], date);
    const blocked = home.problems.length > 0 || away.problems.length > 0;
    const review = home.review.length > 0 || away.review.length > 0;
    return { date, home, away, blocked, review };
  }
  const before = screen(lastDay);
  const after = screen(nextDay);
  const dependsOnException = before.home.exception?.name === exception.name
    && incoming.salary > after.home.incomingLimit;
  return { before, after, dependsOnException };
}

export function expiringSwaps(memphis: Team, outgoing: Contract, partners: Team[]) {
  const swaps = [];
  for (const partner of partners) {
    for (const incoming of partner.players) {
      const { before, dependsOnException } = compareSwap(memphis, outgoing, partner, incoming);
      if (dependsOnException && !before.blocked && !before.review) {
        swaps.push({ partner, incoming });
      }
    }
  }
  return swaps.sort((a, b) => b.incoming.salary - a.incoming.salary);
}

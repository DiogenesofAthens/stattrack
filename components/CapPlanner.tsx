"use client";

import { useState } from "react";
import sheets from "@/data/cap-2026-27.json";
import { evaluate, findSwaps, limits, type Contract, type Goal, type Team } from "@/lib/cap";

const teams: Team[] = sheets;
const cash = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const money = cash.format;
const control = "rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100";
const goals = { tax: "Luxury tax", first: "First apron", second: "Second apron" };
const getTeam = (name: string) => teams.find(t => t.name === name)!;

function Impact({ team, result, active }: {
  team: Team;
  result: ReturnType<typeof evaluate>;
  active: boolean;
}) {
  const lines = [
    ["Cap incl. holds", team.cap, limits.cap],
    ["Luxury tax", team.tax, limits.tax],
    ["First apron", team.apron, limits.first],
    ["Second apron", team.apron, limits.second],
  ] as const;
  return (
    <div className="space-y-3 text-sm tabular-nums" aria-live="polite">
      <div className="grid grid-cols-2 gap-2">
        <div><p className="text-xs text-slate-400">Sending</p>{money(result.outgoing)}</div>
        <div><p className="text-xs text-slate-400">Receiving</p>{money(result.incoming)}</div>
      </div>
      <div className="rounded-lg bg-slate-950/55 p-3">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-400">Apron payroll</span>
          <span className="text-xs">{result.roster} standard contracts</span>
        </div>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
          <strong className="text-2xl tracking-tight">{money(result.apron)}</strong>
          {result.delta !== 0 && <span className={result.delta > 0 ? "text-amber-300" : "text-emerald-300"}>
            {result.delta > 0 ? "+" : ""}{money(result.delta)}
          </span>}
        </div>
        <div className="relative my-3 h-2 rounded bg-slate-700" aria-hidden="true">
          <div className="h-full rounded bg-sky-400" style={{ width: `${Math.min(100, result.apron / 2_500_000)}%` }} />
          {Object.values(limits).map(value => <span key={value} className="absolute -top-1 h-4 w-px bg-slate-100" style={{ left: `${value / 2_500_000}%` }} />)}
        </div>
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="text-slate-400">
            <tr><th className="font-normal">Room</th><th className="text-right font-normal">Before</th><th className="text-right font-normal">After</th></tr>
          </thead>
          <tbody>
            {lines.map(([label, start, line]) => (
              <tr key={label}>
                <th className="py-1 font-normal">{label}{line === result.hardCap && (
                  <span className="block text-xs text-amber-300">{line === team.hardCap ? "Hard cap" : "New hard cap"}</span>
                )}</th>
                <td className="text-right text-slate-300">{money(line - start)}</td>
                <td className={`text-right ${line < start + result.delta ? "text-rose-300" : "text-emerald-300"}`}>
                  {money(line - start - result.delta)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {active && <div className="space-y-1 text-xs leading-5">
        <p className="text-slate-300">Incoming limit before saved exceptions · {money(result.matchingLimit)}</p>
        {!result.problems.length && <p className="text-sky-300">{result.method}</p>}
        {result.problems.map(problem => <p className="text-rose-300" key={problem}>{problem}</p>)}
        {result.review.map(note => <p className="text-amber-300" key={note}>{note}</p>)}
      </div>}
      <details className="text-xs text-slate-300">
        <summary className="cursor-pointer py-1">Unexpired trade exceptions ({result.available.length})</summary>
        {result.available.map(e => <p key={e.name} className="py-1">{e.name} · {money(e.amount)} · expires {e.expires}</p>)}
      </details>
    </div>
  );
}

interface Side {
  team: Team;
  sent: Contract[];
}

function TeamPanel({ side, partner, date, result, update }: {
  result: ReturnType<typeof evaluate>;
  side: Side;
  partner: Side;
  date: string;
  update: (side: Side) => void;
}) {
  const { team, sent } = side;
  function toggle(player: Contract) {
    update({ team, sent: sent.includes(player) ? sent.filter(p => p !== player) : [...sent, player] });
  }
  return (
    <section className="min-w-0 space-y-4 rounded-xl border border-slate-700 bg-slate-800 p-3 sm:p-5">
      <select className={`${control} w-full font-semibold`} aria-label={`Change ${team.name}`} value={team.name}
        onChange={event => update({ team: getTeam(event.target.value), sent: [] })}>
        {teams.map(t => <option key={t.name} disabled={partner.team === t}>{t.name}</option>)}
      </select>
      <Impact team={team} result={result} active={!!(sent.length || partner.sent.length)} />
      <fieldset>
        <legend className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-400">Send from {team.name}</legend>
        <div className="divide-y divide-slate-700">
          {team.players.map(player => (
            <label key={player.name} className="flex min-h-11 cursor-pointer items-center gap-2 rounded px-2 py-2 text-sm hover:bg-slate-700 has-checked:bg-sky-400/15">
              <input type="checkbox" className="size-4 shrink-0 accent-sky-400" checked={sent.includes(player)} onChange={() => toggle(player)} />
              <span className="flex-1">
                {player.name}
                {player.eligible && date < player.eligible && <small className="block text-amber-300">Eligible {player.eligible}</small>}
                {player.combine && date < player.combine && <small className="block text-amber-300">Combine from {player.combine}</small>}
                {player.review && <small className="block text-amber-300">{player.review}</small>}
                {player.kicker && <small className="block text-slate-400">{player.kicker} trade bonus</small>}
              </span>
              <span className="text-xs tabular-nums text-slate-300 sm:text-sm">{money(player.salary)}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </section>
  );
}

export default function CapPlanner() {
  const [left, setLeft] = useState<Side>({ team: getTeam("Denver Nuggets"), sent: [] });
  const [right, setRight] = useState<Side>({ team: getTeam("Utah Jazz"), sent: [] });
  const [date, setDate] = useState("2026-12-15");
  const [goal, setGoal] = useState<Goal>("second");
  const swaps = findSwaps(teams, left.team, goal, date);
  const active = !!(left.sent.length || right.sent.length);
  const checks = [evaluate(left.team, left.sent, right.sent, date), evaluate(right.team, right.sent, left.sent, date)];
  const blocked = checks.some(check => check.problems.length);
  const review = checks.some(check => check.review.length);

  return (
    <>
      <div className="my-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        {Object.entries({ "Salary cap": limits.cap, "Luxury tax": limits.tax, "First apron": limits.first, "Second apron": limits.second }).map(([label, amount]) => (
          <div key={label} className="border-l-2 border-sky-400 pl-3">
            <div className="text-xs text-slate-400">{label}</div>
            <strong className="text-lg tabular-nums sm:text-xl">{money(amount)}</strong>
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-4">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label className="flex flex-wrap items-center gap-2">Get {left.team.name} below
            <select value={goal} onChange={e => setGoal(e.target.value as Goal)} className={control}>
              {Object.entries(goals).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 sm:ml-auto">Trade date
            <input type="date" className={control} min="2026-12-14" max="2027-02-11" value={date}
              onChange={e => { if (e.target.value && e.target.validity.valid) setDate(e.target.value); }} />
          </label>
        </div>
        <p className="my-3 text-xs text-slate-300">One-for-one swaps that keep the three highest salaries, ordered by smallest qualifying savings.</p>
        <div className="grid gap-2 md:grid-cols-3">
          {swaps.map(swap => (
            <button type="button" key={swap.send.name + swap.receive.name} className="cursor-pointer rounded-lg border border-slate-600 p-3 text-left text-sm hover:border-sky-400 focus-visible:border-sky-400"
              onClick={() => {
                setLeft({ team: left.team, sent: [swap.send] });
                setRight({ team: swap.other, sent: [swap.receive] });
              }}>
              <span className="block font-semibold">{swap.send.name} → {swap.receive.name}</span>
              <span className="text-xs text-slate-300">{swap.other.name} · <span className="text-emerald-300">Save {money(swap.savings)}</span></span>
            </button>
          ))}
          {!swaps.length && <p className="col-span-full text-sm text-amber-300">No single swap meets this target under the modeled rules. Try a different line or select a package below.</p>}
        </div>
      </div>
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-slate-900 py-4 text-sm">
        <div>
          <p role="status" className={!active ? "text-slate-300" : blocked ? "text-rose-300" : review ? "text-amber-300" : "text-emerald-300"}>
            {!active ? "Try a swap above or select players below." : blocked ? "Trade blocked under modeled rules" : review ? "Contract or roster review needed" : "Both sides pass the salary screen"}
          </p>
          {active && (
            <p className="mt-1 text-xs text-slate-300">
              {left.sent.map(p => p.name).join(", ") || "No players"} ↔ {right.sent.map(p => p.name).join(", ") || "No players"}
            </p>
          )}
        </div>
        <button type="button" disabled={!active} className="shrink-0 cursor-pointer text-sky-300 disabled:opacity-50"
          onClick={() => { setLeft({ ...left, sent: [] }); setRight({ ...right, sent: [] }); }}>Clear trade</button>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <TeamPanel side={left} partner={right} date={date} result={checks[0]} update={setLeft} />
        <TeamPanel side={right} partner={left} date={date} result={checks[1]} update={setRight} />
      </div>
    </>
  );
}

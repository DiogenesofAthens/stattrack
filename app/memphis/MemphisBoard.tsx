"use client";

import { useMemo, useState } from "react";
import { limits, type Team } from "@/lib/cap";
import { compareSwap, exceptionWindow, expiringSwaps } from "@/lib/memphis";

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format;
const dateLabel = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format;
const panel = "rounded-xl border border-slate-700 bg-slate-800";
const select = "mt-1.5 block w-full rounded-lg border border-slate-600 bg-slate-900 p-2.5 text-base font-medium text-white";
const caption = "text-xs font-medium text-slate-300";

type Screen = ReturnType<typeof compareSwap>["before"];

function DateScreen({ screen, scale, partner }: { screen: Screen; scale: number; partner: Team }) {
  const { home, away, date, blocked, review } = screen;
  const gap = home.incomingLimit - home.incoming;
  const status = blocked ? "Blocked" : review ? "Review" : "Passes";
  const tone = blocked ? "text-rose-300" : review ? "text-amber-300" : "text-emerald-300";
  return (
    <section className="min-w-0 rounded-lg bg-slate-950/55 p-2.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h3 className="font-semibold">{dateLabel(new Date(date))}</h3>
        <span className={`text-sm font-semibold ${tone}`}>{status}</span>
      </div>
      <p className="mt-3 text-xs text-slate-400">Memphis incoming limit</p>
      <p className="text-base font-bold tracking-tight min-[380px]:text-lg sm:text-2xl">{money(home.incomingLimit)}</p>
      <div className="relative my-3 h-2 rounded-full bg-slate-700" aria-hidden="true">
        <div className="h-full rounded-full bg-sky-300" style={{ width: `${100 * home.incomingLimit / scale}%` }} />
        <div className="absolute -top-1 h-4 w-0.5 bg-amber-300" style={{ left: `${100 * home.incoming / scale}%` }} />
      </div>
      <p className={`text-xs sm:text-sm font-semibold ${gap < 0 ? "text-rose-300" : "text-emerald-300"}`}>
        {money(Math.abs(gap))} {gap < 0 ? "over" : "under"} limit
      </p>
      <div className="mt-3 space-y-2 text-xs leading-5 text-slate-300">
        {([["Memphis", home], [partner.name, away]] as const).map(([name, check]) => {
          return (
            <div key={name}>
              <strong className="text-slate-100">{name}</strong>
              {!check.problems.length && <p>{check.method}</p>}
              {check.problems.map(issue => <p key={issue} className="text-rose-300">{issue}</p>)}
              {check.review.map(note => <p key={note} className="text-amber-300">{note}</p>)}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function MemphisBoard({ teams }: { teams: Team[] }) {
  const memphis = teams.find(team => team.name === "Memphis Grizzlies")!;
  const partners = useMemo(() => teams.filter(team => team !== memphis), [teams, memphis]);
  const { exception, lastDay } = exceptionWindow(memphis);
  const initialPartner = partners.find(team => team.name === "Denver Nuggets")!;
  const initialSend = memphis.players.find(player => player.name === "Jaylen Wells")!;
  const initialReceive = initialPartner.players.find(player => player.name === "Cameron Johnson")!;
  const [send, setSend] = useState(initialSend);
  const [partner, setPartner] = useState(initialPartner);
  const [receive, setReceive] = useState(initialReceive);
  const [query, setQuery] = useState("");
  const { before, after, dependsOnException } = compareSwap(memphis, send, partner, receive);
  const options = useMemo(() => expiringSwaps(memphis, send, partners), [memphis, send, partners]);
  const matches = options.filter(({ incoming, partner }) =>
    `${incoming.name} ${partner.name}`.toLowerCase().includes(query.trim().toLowerCase())
  );
  const scale = Math.max(before.home.incomingLimit, after.home.incomingLimit, receive.salary);
  const difference = before.home.delta;
  function reset() {
    setSend(initialSend);
    setPartner(initialPartner);
    setReceive(initialReceive);
    setQuery("");
  }

  return (
    <div className="mt-5 space-y-5 tabular-nums">
      <section className="grid items-center gap-5 rounded-xl border border-sky-300/20 border-l-4 border-l-amber-300 bg-[#1d3455] p-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <h2 className="text-sm font-medium text-sky-200">{exception.name} trade exception</h2>
          <p className="my-1 text-3xl font-bold tracking-tight">{money(exception.amount)}</p>
          <p className="text-sm text-slate-200">Expires <strong className="text-amber-300">{dateLabel(new Date(lastDay))}, 2027</strong> · 8 days before the Feb 11 trade deadline</p>
        </div>
        <div className="col-span-full grid grid-cols-2 gap-4 sm:col-span-1 lg:col-span-2">
          <div>
            <p className={caption}>Tax room</p>
            <p className="text-lg font-semibold sm:text-xl">{money(limits.tax - memphis.tax)}</p>
          </div>
          <div>
            <p className={caption}>First apron room</p>
            <p className="text-lg font-semibold sm:text-xl">{money(limits.first - memphis.apron)}</p>
          </div>
        </div>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        <section id="comparison" className={`${panel} min-w-0 scroll-mt-4 p-4 sm:p-5`}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-semibold tracking-tight">What changes overnight?</h2>
            <button onClick={reset} className="cursor-pointer p-1 text-sm text-sky-300 hover:underline">Reset</button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={caption}>Memphis sends
              <select className={select} value={send.name} onChange={e => setSend(memphis.players[e.target.selectedIndex])}>
                {memphis.players.map(player => <option key={player.name}>{player.name}</option>)}
              </select>
            </label>
            <label className={caption}>Trade partner
              <select className={select} value={partner.name} onChange={e => {
                const other = partners[e.target.selectedIndex];
                setPartner(other);
                setReceive(other.players[0]);
              }}>
                {partners.map(team => <option key={team.name}>{team.name}</option>)}
              </select>
            </label>
            <label className={caption}>Memphis receives
              <select className={select} value={receive.name} onChange={e => setReceive(partner.players[e.target.selectedIndex])}>
                {partner.players.map(player => <option key={player.name}>{player.name}</option>)}
              </select>
            </label>
          </div>
          <div aria-live="polite">
            <div className="my-4 flex flex-wrap justify-between gap-2 text-sm">
              <p>{send.name} <span className="text-slate-300">· {money(send.salary)} out</span></p>
              <p>{receive.name} <span className="text-amber-300">· {money(receive.salary)} in</span></p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              <DateScreen screen={before} scale={scale} partner={partner} />
              <DateScreen screen={after} scale={scale} partner={partner} />
            </div>
            <p className="mt-3 text-xs text-slate-400">Blue shows the incoming limit. The gold marker shows {receive.name}’s salary.</p>
            {dependsOnException && !before.blocked && (
              <p className="mt-4 text-sm leading-6 text-slate-200">
                Memphis needs the Jackson exception for this swap. After it expires, sending {send.name} leaves a
                <strong className="text-white"> {money(receive.salary - after.home.incomingLimit)} </strong>
                shortfall for {receive.name}.
              </p>
            )}
          </div>
          <details className="mt-3 text-sm text-slate-300">
            <summary className="cursor-pointer py-1 text-sky-300">How the limit works</summary>
            <p className="mt-2 leading-6">The {money(exception.amount)} exception can absorb up to {money(exception.amount + 250_000)} with the $250,000 allowance below the first apron. Memphis can use the higher of a standalone exception and ordinary salary matching. The two amounts cannot be combined. Retaining exceptions absorbs the apparent cap room.</p>
          </details>
          <h3 className="mt-5 border-t border-slate-700 pt-4 font-semibold">Projected payroll impact</h3>
          <p className="mt-1 text-xs text-slate-400">If completed · Memphis {difference >= 0 ? "adds" : "saves"} {money(Math.abs(difference))}</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {([ [memphis, before.home], [partner, before.away] ] as const).map(([team, result]) => (
              <div key={team.name} className="text-xs leading-6">
                <h4 className="font-semibold text-sky-200">{team.name} · {result.roster} contracts</h4>
                <dl className="text-slate-300">
                  {([["Apron payroll now", team.apron], ["After trade", result.apron], ["Tax room after", limits.tax - team.tax - result.delta], ["First apron room after", limits.first - result.apron]] as const).map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-2">
                      <dt>{label}</dt><dd className={value < 0 ? "text-rose-300" : "text-white"}>{money(value)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </section>

        <aside className={`${panel} min-w-0 p-4 sm:p-5`}>
          <h2 className="text-lg font-semibold tracking-tight">Contracts affected ({options.length})</h2>
          <p className="mt-1 text-sm leading-5 text-slate-300">For {send.name}, these swaps pass both salary checks on Feb 3 and exceed Memphis’s limit on Feb 4. Cases needing review are excluded.</p>
          <input type="search" aria-label="Search by player or team" placeholder="Search by player or team" className={`${select} my-4`}
            value={query} onChange={e => setQuery(e.target.value)} />
          <div className="max-h-[32rem] divide-y divide-slate-700 overflow-y-auto">
            {matches.map(({ incoming, partner: team }) => (
              <button key={team.name + incoming.name} aria-pressed={receive === incoming}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded px-2 py-3 text-left text-sm hover:bg-slate-700 aria-pressed:bg-sky-300/15 aria-pressed:text-sky-200"
                onClick={() => {
                  setPartner(team);
                  setReceive(incoming);
                  if (window.innerWidth < 1024) document.getElementById("comparison")?.scrollIntoView();
                }}>
                <span className="font-medium">{incoming.name}<span className="block text-xs font-normal text-slate-400">{team.name}</span></span>
                <span className="text-xs">{money(incoming.salary)}</span>
              </button>
            ))}
            {!matches.length && <p className="py-2 text-sm text-slate-300">{options.length ? "No matches. Try another player or team." : "No swaps depend on this exception. Try another outgoing salary."}</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}

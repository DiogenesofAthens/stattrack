import SiteHeader from "@/components/SiteHeader";
import CapPlanner from "@/components/CapPlanner";
import Link from "next/link";

export const metadata = {
  title: "Trade & salary cap planner | StatTrack",
  description: "Explore two-team NBA salary trades and their effect on each team's cap, tax and apron room.",
};

export default function CapPage() {
  return (
    <>
      <SiteHeader section="cap" />
      <main className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">2026–27 · Front office demo</p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold tracking-tight">Trade &amp; salary cap planner</h1>
          <Link href="/memphis" className="text-sm font-semibold text-sky-300 hover:underline">Memphis exception tracker →</Link>
        </div>
        <p className="mt-2 text-sm text-slate-300">
          Choose two teams and select the players each would send. Estimates use Dec 14 cap sheets.
        </p>
        <CapPlanner />
        <footer className="mt-7 space-y-2 text-xs leading-5 text-slate-400 [&_a]:text-sky-300 [&_a]:underline">
          <p>
            Salary screen only. Each side uses one package and one matching method. Figures assume listed salaries
            transfer dollar for dollar. Check incentives, guarantees, bonuses, consents, individual exceptions and
            roster moves before relying on a result. Picks and cash are excluded.
          </p>
          <p>
            <a href="https://jjnba.com/">JJNBA cap sheets</a> · <a href="https://jjnba.com/cba/trade-restrictions/">Restrictions</a> ·{" "}
            <a href="https://jjnba.com/cba/trade-exceptions/">Trade exceptions</a> ·{" "}
            <a href="https://www.nba.com/news/nba-salary-cap-2026-27-season">NBA.com thresholds</a> ·{" "}
            <a href="https://www.nbpa.com/cba">CBA Article VII</a> §§2(e) aprons, 6(j) matching, 8(d) eligibility
          </p>
        </footer>
      </main>
    </>
  );
}

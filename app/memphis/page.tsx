import SiteHeader from "@/components/SiteHeader";
import sheets from "@/data/cap-2026-27.json";
import { hasAccess, lock, unlock } from "./session";
import MemphisBoard from "./MemphisBoard";

export const metadata = {
  title: "Memphis | StatTrack",
  robots: { index: false, follow: false },
};

export default async function MemphisPage({ searchParams }: PageProps<"/memphis">) {
  const authorized = await hasAccess();
  const { error } = await searchParams;
  return (
    <>
      <SiteHeader section="cap" />
      {authorized ? (
        <main className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">2026–27 · Trade deadline</p>
            <form action={lock}>
              <button className="cursor-pointer text-sm text-slate-300 hover:text-white">Sign out</button>
            </form>
          </div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Memphis Grizzlies</h1>
          <MemphisBoard teams={sheets} />
          <footer className="mt-6 space-y-1 text-xs leading-5 text-slate-400 [&_a]:text-sky-300 [&_a]:underline">
            <p>Hypothetical one-for-one salary checks using Dec 14, 2026 rosters and listed salaries. Both dates assume retained exceptions and no intervening moves. Picks, cash, bonus adjustments, alternate structures and player value are outside this screen.</p>
            <p>
              <a href="https://jjnba.com/team/memphis-grizzlies/">Cap sheet</a> ·{" "}
              <a href="https://www.reedrosenbacher.com/cap-sheets/memphis-grizzlies">Exception balances</a> ·{" "}
              <a href="https://www.nba.com/news/key-dates">NBA dates</a> ·{" "}
              <a href="https://www.nbpa.com/cba">CBA Article VII</a> §§2(e), 6(j), 6(n), 8(d)
            </p>
          </footer>
        </main>
      ) : (
        <main className="mx-auto w-full max-w-md px-5 py-16 sm:py-28">
          <div className="rounded-2xl border border-slate-700 bg-slate-800 p-6 shadow-xl sm:p-8">
            <div className="mb-6 h-1 w-10 bg-amber-300" />
            <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">Memphis · 2026–27</p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight">Trade exception tracker</h1>
            <form action={unlock} className="mt-7 space-y-4">
              <label className="block text-sm font-medium">
                Password
                <input type="password" name="password" autoComplete="current-password" required
                  className="mt-2 block w-full rounded-lg border border-slate-600 bg-slate-950 p-3 text-base focus:outline-sky-300" />
              </label>
              {error && <p role="alert" className="text-sm text-rose-300">Check the password and try again.</p>}
              <button className="w-full cursor-pointer rounded-lg bg-sky-300 p-3 font-semibold text-slate-950 hover:bg-sky-200">Open tracker →</button>
            </form>
          </div>
        </main>
      )}
    </>
  );
}

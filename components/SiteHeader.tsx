import Link from "next/link";

export default function SiteHeader({ section }: { section: "dashboard" | "cap" }) {
  return (
    <header className="border-b border-slate-700 bg-slate-950/40">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="font-black tracking-tight text-sky-400 sm:text-lg">
          STAT<span className="text-slate-100">TRACK</span>
        </Link>
        <nav className="flex gap-4 text-sm font-medium text-slate-300 sm:gap-8">
          {(["dashboard", "cap"] as const).map(key => (
            <Link key={key} href={key === "cap" ? "/cap" : "/"}
              aria-current={section === key ? "page" : undefined}
              className="border-b-2 border-transparent py-5 hover:text-white aria-[current=page]:border-sky-400 aria-[current=page]:text-sky-300">
              {key === "cap" ? "Cap planner" : "Dashboard"}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}

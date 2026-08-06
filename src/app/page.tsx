import Link from "next/link";

export default function Home() {
  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-md text-center">
        <div className="font-head text-3xl font-semibold text-gold">
          DisputeFlow
        </div>
        <p className="mt-2 text-sm text-slate-400">
          Dispute &amp; Compliance operations — AB Solutions
        </p>

        <div className="mt-8 grid gap-3">
          <Link
            href="/agent"
            className="rounded-lg border border-line bg-panel px-4 py-4 text-left transition hover:border-gold/50"
          >
            <div className="font-head text-lg text-ice">Agent view</div>
            <div className="text-xs text-slate-400">
              My queue, deadlines, submitted cases, and my KPIs.
            </div>
          </Link>
          <Link
            href="/manager"
            className="rounded-lg border border-line bg-panel px-4 py-4 text-left transition hover:border-gold/50"
          >
            <div className="font-head text-lg text-ice">Manager view</div>
            <div className="text-xs text-slate-400">
              Operations, agent rollup, win-rate analytics, queues.
            </div>
          </Link>
        </div>

        <p className="mt-8 text-[11px] text-slate-600">
          Created by Rudgie Mae Manicad · Dispute &amp; Compliance Manager
        </p>
      </div>
    </div>
  );
}

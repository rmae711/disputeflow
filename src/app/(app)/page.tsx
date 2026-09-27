import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Ops = {
  received: number; unassigned: number; in_work: number; submitted: number; won: number; lost: number; closed: number;
  win_rate: number | null; open_total: number; overdue: number; due_today: number; due_48h: number; at_risk: number;
};
type Today = {
  received_today: number; due_today: number; overdue: number; answered_today: number;
  unassigned: number; open_total: number; warnings_open: number; warnings_preshipment: number;
};
type WinRow = {
  month: string; disputes: number; decided: number; pending: number; won: number; lost: number;
  rdr: number; rdr_lost: number; contested_won: number; contested_lost: number;
  contested_rate: number | null; naive_rate: number | null;
  alerts: number; alerts_rdr: number; alerts_fraud: number; alerts_fee: number;
};
type StoreRow = {
  store: string; won: number; contested_lost: number; rdr_lost: number;
  pending: number; contested_rate: number | null; not_hydrated: number;
};

function compactMoney(n: number): string {
  if (n >= 1000) return `$${(n / 1000).toFixed(1)}k`;
  return `$${n.toFixed(0)}`;
}

const Spark = ({ color = "#4edea3", opacity = 0.3 }: { color?: string; opacity?: number }) => (
  <div className="absolute bottom-0 left-0 w-full h-14" style={{ opacity }}>
    <svg className="w-full h-full" viewBox="0 0 400 100" preserveAspectRatio="none">
      <path d="M0 70 Q 100 50, 200 65 T 400 45" fill="none" stroke={color} strokeWidth="3" />
    </svg>
  </div>
);

export default async function Operations({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login");
  if (!ctx.isManager) redirect("/queue");
  const supabase = ctx.supabase;
  const { month } = await searchParams;

  // Current month on Asia/Manila; selectable via ?month=YYYY-MM.
  const currentYm = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit" }).format(new Date()).slice(0, 7);
  const selectedYm = /^\d{4}-\d{2}$/.test(month ?? "") ? (month as string) : currentYm;
  const monthStartIso = `${selectedYm}-01T00:00:00+08:00`;

  const [{ data: opsRows }, { data: todayRows }, { data: wrRows }, { data: storeRows }] = await Promise.all([
    supabase.rpc("ops_month_stats", { p_month_start: monthStartIso }),
    supabase.rpc("day_overview"),
    supabase.rpc("winrate_rdr_by_month"),
    supabase.rpc("winrate_by_store"),
  ]);
  const ops = ((Array.isArray(opsRows) ? opsRows[0] : opsRows) ?? {}) as Ops;
  const today = (Array.isArray(todayRows) ? todayRows[0] : todayRows) as Today | undefined;
  const winRows = ((wrRows ?? []) as WinRow[]).filter((r) => r.decided > 0 || r.pending > 0);
  const storeWin = (storeRows ?? []) as StoreRow[];

  const [y, m] = selectedYm.split("-").map(Number);
  const prevYm = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
  const nextYm = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  const canGoNext = selectedYm < currentYm;
  const monthLabel = new Date(monthStartIso).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "Asia/Manila" });

  const winRate = ops.win_rate ?? 0;

  const kpis = [
    { label: "Open disputes", value: (ops.open_total ?? 0).toString(), sub: `${ops.due_today ?? 0} due today`, accent: false, spark: "#4edea3", op: 0.3 },
    { label: "Overdue", value: (ops.overdue ?? 0).toString(), sub: "past deadline", accent: false, spark: "#e5e2e1", op: 0.12 },
    { label: "Unassigned", value: (ops.unassigned ?? 0).toString(), sub: "awaiting agent", accent: false, spark: "#4cd7f6", op: 0.3 },
    { label: "At risk", value: compactMoney(ops.at_risk ?? 0), sub: "claim exposure", accent: true, spark: "#4edea3", op: 0.5 },
  ];

  const alerts = [
    { title: `${ops.overdue ?? 0} Overdue`, desc: "Past response deadline", tone: "error" as const, tag: (ops.overdue ?? 0) > 0 ? "Urgent" : "Clear" },
    { title: `${ops.due_48h ?? 0} Due in 48h`, desc: "Upcoming deadlines", tone: "primary" as const, tag: "Watch" },
    { title: `${today?.warnings_preshipment ?? 0} Pre-shipment warnings`, desc: "May become chargebacks", tone: "error" as const, tag: (today?.warnings_preshipment ?? 0) > 0 ? "Urgent" : "Clear" },
    { title: `${ops.unassigned ?? 0} Unassigned`, desc: "Awaiting agent assignment", tone: "primary" as const, tag: "Watch" },
  ];

  const pipeline = [
    { label: "Received", value: ops.received ?? 0, tone: "" },
    { label: "Unassigned", value: ops.unassigned ?? 0, tone: "text-error" },
    { label: "In work", value: ops.in_work ?? 0, tone: "" },
    { label: "Submitted", value: ops.submitted ?? 0, tone: "" },
    { label: "Won", value: ops.won ?? 0, tone: "text-primary" },
    { label: "Lost", value: ops.lost ?? 0, tone: "text-error" },
  ];

  return (
    <div className="max-w-[1440px] mx-auto space-y-6">
      {/* Hero + month switcher */}
      <section className="flex items-end justify-between flex-wrap gap-3">
        <div className="space-y-1">
          <p className="font-label-mono text-label-mono text-on-surface-variant uppercase">{monthLabel}</p>
          <h2 className="font-display-lg text-[40px] leading-none text-on-surface font-bold tracking-tight">Operations</h2>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/?month=${prevYm}`} className="w-10 h-10 flex items-center justify-center rounded-lg bg-surface-container-high border border-outline-variant text-on-surface hover:bg-surface-container-highest transition-colors">
            <span className="material-symbols-outlined">chevron_left</span>
          </Link>
          <span className="font-label-mono text-body-md text-on-surface px-2 min-w-[120px] text-center">{monthLabel}</span>
          {canGoNext ? (
            <Link href={`/?month=${nextYm}`} className="w-10 h-10 flex items-center justify-center rounded-lg bg-surface-container-high border border-outline-variant text-on-surface hover:bg-surface-container-highest transition-colors">
              <span className="material-symbols-outlined">chevron_right</span>
            </Link>
          ) : (
            <span className="w-10 h-10 flex items-center justify-center rounded-lg border border-outline-variant text-on-surface-variant/30">
              <span className="material-symbols-outlined">chevron_right</span>
            </span>
          )}
        </div>
      </section>

      {/* Today at a glance (live, today) */}
      <section className="glass-card inner-stroke rounded-xl p-6">
        <p className="font-label-mono text-[10px] text-on-surface-variant uppercase tracking-[0.1em] mb-4">Today at a glance</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-6">
          <Stat label="Received today" value={(today?.received_today ?? 0).toString()} sub="new disputes" valueClass="text-primary" />
          <Stat label="Due today" value={(today?.due_today ?? 0).toString()} sub="deadline today" valueClass={(today?.due_today ?? 0) > 0 ? "text-primary" : "text-on-surface"} />
          <Stat label="Overdue" value={(today?.overdue ?? 0).toString()} sub="past deadline" valueClass={(today?.overdue ?? 0) > 0 ? "text-error" : "text-on-surface"} />
          <Stat label="Answered today" value={(today?.answered_today ?? 0).toString()} sub="submitted + Whop" />
          <Stat label="Unassigned" value={(today?.unassigned ?? 0).toString()} sub="awaiting agent" valueClass={(today?.unassigned ?? 0) > 0 ? "text-error" : "text-on-surface"} />
          <Stat label="Warnings" value={(today?.warnings_preshipment ?? 0).toString()} sub={`${today?.warnings_open ?? 0} open · pre-ship`} valueClass={(today?.warnings_preshipment ?? 0) > 0 ? "text-error" : "text-on-surface"} last />
        </div>
      </section>

      {/* KPI cards (this month) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {kpis.map((k) => (
          <div
            key={k.label}
            className={`glass-card inner-stroke p-6 rounded-xl relative overflow-hidden ${k.accent ? "bg-gradient-to-br from-[#0a0a0a] to-[#08130d]" : ""}`}
          >
            <div className="relative z-10">
              <p className={`font-label-mono text-label-mono uppercase ${k.accent ? "text-primary" : "text-on-surface-variant"}`}>{k.label}</p>
              <h3 className={`text-[40px] font-bold leading-none mt-4 ${k.accent ? "text-primary" : "text-on-surface"}`}>{k.value}</h3>
              <p className="text-on-surface-variant mt-1 text-[13px]">{k.sub}</p>
            </div>
            <Spark color={k.spark} opacity={k.op} />
          </div>
        ))}
      </section>

      {/* Priority alerts + Operational health */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass-card inner-stroke p-6 rounded-xl lg:col-span-1">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h4 className="font-headline-md text-body-lg font-bold text-on-surface">Priority alerts</h4>
              <p className="text-on-surface-variant text-body-md">Live signals</p>
            </div>
          </div>
          <div className="space-y-3">
            {alerts.map((a) => (
              <div key={a.title} className="flex items-center justify-between p-4 bg-surface-container rounded-lg hover:bg-surface-container-high transition-colors">
                <div className="flex items-center gap-3">
                  <div className={`w-1.5 h-1.5 rounded-full ${a.tone === "error" ? "bg-error" : "bg-primary"}`} />
                  <div>
                    <p className="font-bold text-on-surface text-body-md">{a.title}</p>
                    <p className="text-[12px] text-on-surface-variant">{a.desc}</p>
                  </div>
                </div>
                <span
                  className={`font-label-mono text-[10px] uppercase px-2 py-0.5 rounded ${
                    a.tag === "Urgent" ? "bg-error-container text-on-error-container" : "bg-surface-container-highest text-on-surface-variant"
                  }`}
                >
                  {a.tag}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card inner-stroke p-6 rounded-xl lg:col-span-2">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h4 className="font-headline-md text-body-lg font-bold text-on-surface">Operational health</h4>
              <p className="text-on-surface-variant text-body-md">Pipeline &amp; response metrics · {monthLabel}</p>
            </div>
          </div>
          <div className="space-y-8">
            <div>
              <p className="font-label-mono text-[10px] text-on-surface-variant uppercase tracking-[0.1em] mb-4">Pipeline</p>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-4">
                {pipeline.map((p) => (
                  <div key={p.label} className="space-y-1">
                    <p className="text-[12px] text-on-surface-variant">{p.label}</p>
                    <p className={`text-2xl font-bold ${p.tone || "text-on-surface"}`}>{p.value}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-surface-container/50 p-6 rounded-xl grid grid-cols-2 sm:grid-cols-4 gap-6">
              <Stat label="Win rate" value={`${winRate}%`} sub={`${ops.won ?? 0}W · ${ops.lost ?? 0}L`} />
              <Stat label="Due in 48h" value={(ops.due_48h ?? 0).toString()} sub="upcoming" valueClass="text-primary" />
              <Stat label="Overdue" value={(ops.overdue ?? 0).toString()} sub="past deadline" valueClass={(ops.overdue ?? 0) > 0 ? "text-error" : "text-on-surface"} />
              <Stat label="At risk" value={compactMoney(ops.at_risk ?? 0)} sub="claim exposure" last />
            </div>
          </div>
        </div>
      </section>

      {/* Win rate — by store (matches Whop: RDR auto-refunds excluded) */}
      <section className="glass-card inner-stroke p-6 rounded-xl">
        <div className="flex justify-between items-center mb-1 flex-wrap gap-2">
          <div>
            <h4 className="font-headline-md text-body-lg font-bold text-on-surface">Win rate by store</h4>
            <p className="text-on-surface-variant text-body-md">Contested win rate — Visa RDR auto-refunds excluded (matches Whop&apos;s Won/Lost tabs)</p>
          </div>
        </div>
        <div className="overflow-x-auto mt-4">
          <table className="w-full text-body-md min-w-[720px]">
            <thead>
              <tr className="text-on-surface-variant border-b border-outline-variant">
                <th className="text-left font-label-mono text-[10px] uppercase tracking-wider py-3 pr-4">Store</th>
                <th className="text-right font-label-mono text-[10px] uppercase tracking-wider px-3 py-3">Won</th>
                <th className="text-right font-label-mono text-[10px] uppercase tracking-wider px-3 py-3">Lost (contested)</th>
                <th className="text-right font-label-mono text-[10px] uppercase tracking-wider px-3 py-3">RDR auto-refund</th>
                <th className="text-right font-label-mono text-[10px] uppercase tracking-wider px-3 py-3">Pending</th>
                <th className="text-right font-label-mono text-[10px] uppercase tracking-wider pl-3 py-3">Contested win rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {storeWin.length === 0 && (
                <tr><td colSpan={6} className="py-8 text-center text-on-surface-variant">No data yet.</td></tr>
              )}
              {storeWin.map((r) => (
                <tr key={r.store} className="hover:bg-surface-container-high/40 transition-colors">
                  <td className="py-3 pr-4 font-medium text-on-surface">{r.store}</td>
                  <td className="py-3 px-3 text-right text-primary">{r.won}</td>
                  <td className="py-3 px-3 text-right text-on-surface">{r.contested_lost}</td>
                  <td className="py-3 px-3 text-right text-[#f5b445]">{r.rdr_lost}</td>
                  <td className="py-3 px-3 text-right text-on-surface-variant">{r.pending.toLocaleString()}</td>
                  <td className="py-3 pl-3 text-right">
                    {r.contested_rate == null ? <span className="text-on-surface-variant">—</span> : (
                      <span className={`text-2xl font-bold ${r.contested_rate >= 30 ? "text-primary" : r.contested_rate >= 15 ? "text-on-surface" : "text-error"}`}>{r.contested_rate}%</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-on-surface-variant mt-3">
          Contested win rate = won ÷ (won + contested lost). RDR auto-refunds are excluded because Whop resolves them automatically (they don&apos;t appear in Whop&apos;s Won/Lost tabs either). Decided-to-date.
        </p>
      </section>

      {/* Win rate — RDR-adjusted, monthly */}
      <section className="glass-card inner-stroke p-6 rounded-xl">
        <div className="flex justify-between items-center mb-1 flex-wrap gap-2">
          <div>
            <h4 className="font-headline-md text-body-lg font-bold text-on-surface">Win rate — RDR-adjusted</h4>
            <p className="text-on-surface-variant text-body-md">Contested win rate excludes Visa RDR auto-refunds · by bank respond-by month</p>
          </div>
          <span className="font-label-mono text-[10px] uppercase px-2 py-1 rounded bg-surface-container-highest text-on-surface-variant">decided-to-date</span>
        </div>
        <div className="overflow-x-auto mt-4">
          <table className="w-full text-body-md min-w-[820px]">
            <thead>
              <tr className="text-on-surface-variant border-b border-outline-variant">
                <th className="text-left font-label-mono text-[10px] uppercase tracking-wider py-3 pr-4">Month</th>
                <th className="text-right font-label-mono text-[10px] uppercase tracking-wider px-3 py-3">Early alerts</th>
                <th className="text-right font-label-mono text-[10px] uppercase tracking-wider px-3 py-3">Disputes</th>
                <th className="text-right font-label-mono text-[10px] uppercase tracking-wider px-3 py-3">Decided</th>
                <th className="text-right font-label-mono text-[10px] uppercase tracking-wider px-3 py-3">Pending</th>
                <th className="text-right font-label-mono text-[10px] uppercase tracking-wider px-3 py-3">RDR auto-refund</th>
                <th className="text-right font-label-mono text-[10px] uppercase tracking-wider px-3 py-3">Contested (W–L)</th>
                <th className="text-right font-label-mono text-[10px] uppercase tracking-wider pl-3 py-3">Contested win rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {winRows.length === 0 && (
                <tr><td colSpan={8} className="py-8 text-center text-on-surface-variant">No data yet.</td></tr>
              )}
              {winRows.map((r) => (
                <tr key={r.month} className="hover:bg-surface-container-high/40 transition-colors">
                  <td className="py-3 pr-4 font-medium text-on-surface">{r.month}</td>
                  <td className="py-3 px-3 text-right text-on-surface-variant">{r.alerts.toLocaleString()}{r.alerts_fee > 0 && <span className="text-[11px] text-on-surface-variant/70"> · {r.alerts_fee} fee</span>}</td>
                  <td className="py-3 px-3 text-right text-on-surface">{r.disputes.toLocaleString()}</td>
                  <td className="py-3 px-3 text-right text-on-surface">{r.decided.toLocaleString()}</td>
                  <td className="py-3 px-3 text-right text-on-surface-variant">{r.pending.toLocaleString()}</td>
                  <td className="py-3 px-3 text-right text-[#f5b445]">{r.rdr.toLocaleString()}</td>
                  <td className="py-3 px-3 text-right text-on-surface">{r.contested_won}–{r.contested_lost}</td>
                  <td className="py-3 pl-3 text-right">
                    {r.contested_rate == null ? <span className="text-on-surface-variant">—</span> : (
                      <span className={`text-2xl font-bold ${r.contested_rate >= 30 ? "text-primary" : r.contested_rate >= 15 ? "text-on-surface" : "text-error"}`}>{r.contested_rate}%</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-on-surface-variant mt-3">
          Contested win rate = won ÷ (won + lost) with Visa RDR auto-refunds removed. Figures are decided-to-date and rise as pending cases are ruled. RDR data covers Jun 2026 onward.
        </p>
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  sub,
  valueClass = "text-on-surface",
  last = false,
}: {
  label: string;
  value: string;
  sub: string;
  valueClass?: string;
  last?: boolean;
}) {
  return (
    <div className={`space-y-2 ${last ? "" : "sm:border-r sm:border-outline-variant sm:pr-4"}`}>
      <p className="font-label-mono text-[10px] text-on-surface-variant uppercase">{label}</p>
      <p className={`text-3xl font-bold ${valueClass}`}>{value}</p>
      <p className="text-[10px] text-on-surface-variant">{sub}</p>
    </div>
  );
}

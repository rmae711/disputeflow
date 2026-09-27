import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import { money, fmtDuration } from "@/lib/format";
import ReportExport from "@/components/ReportExport";

export const dynamic = "force-dynamic";

type StoreRow = { store: string; received: number; submitted: number; won: number; contested_lost: number; rdr_lost: number; win_rate: number | null; at_risk: number };
type ReasonRow = { reason: string; count: number; won: number; contested_lost: number; rdr_lost: number; win_rate: number | null };
type AgentRow = { agent: string; answered: number; submitted: number; won: number; contested_lost: number; win_rate: number | null; avg_handle_seconds: number | null };
type Report = {
  received: number; submitted: number; won: number; lost: number; rdr_lost: number; contested_lost: number; open: number;
  win_rate: number | null; loss_rate: number | null; won_share: number | null; contested_loss_share: number | null; rdr_share: number | null;
  win_rate_naive: number | null; at_risk: number; lost_value: number; rdr_value: number; avg_handle_seconds: number | null;
  alerts: number; alerts_fee_count: number; alerts_fee_usd: number; alerts_by_type: Record<string, number>;
  by_store: StoreRow[]; by_reason: ReasonRow[]; by_agent: AgentRow[];
};

function Tile({ label, value, sub, tone }: { label: string; value: string | number; sub?: string; tone?: "primary" | "error" | "amber" }) {
  const cls = tone === "error" ? "text-error" : tone === "primary" ? "text-primary" : tone === "amber" ? "text-[#f5b445]" : "text-on-surface";
  return (
    <div className="glass-card inner-stroke rounded-xl p-5">
      <p className="font-label-mono text-[10px] uppercase tracking-wider text-on-surface-variant">{label}</p>
      <p className={`text-3xl font-bold mt-1 ${cls}`}>{value}</p>
      {sub && <p className="text-[12px] text-on-surface-variant mt-0.5">{sub}</p>}
    </div>
  );
}

export default async function Reports({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login");
  if (!ctx.isManager) redirect("/queue");
  const { month } = await searchParams;

  const currentYm = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit" }).format(new Date()).slice(0, 7);
  const selectedYm = /^\d{4}-\d{2}$/.test(month ?? "") ? (month as string) : currentYm;
  const monthStartIso = `${selectedYm}-01T00:00:00+08:00`;

  const [{ data }, { data: ev }] = await Promise.all([
    ctx.supabase.rpc("report_month", { p_month_start: monthStartIso }),
    ctx.supabase.rpc("evidence_scorecard"),
  ]);
  type EvRow = { store?: string; agent?: string; audited: number; avg_score: number | null; self_defeating: number; self_defeating_pct: number | null };
  const evByStore = ((ev?.by_store ?? []) as EvRow[]);
  const evByAgent = ((ev?.by_agent ?? []) as EvRow[]);
  const r = (data ?? {}) as Report;
  const byStore = r.by_store ?? [];
  const byReason = r.by_reason ?? [];
  const byAgent = r.by_agent ?? [];

  const [y, m] = selectedYm.split("-").map(Number);
  const prevYm = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
  const nextYm = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  const canGoNext = selectedYm < currentYm;
  const monthLabel = new Date(monthStartIso).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "Asia/Manila" });

  const won = r.won_share ?? 0, cl = r.contested_loss_share ?? 0, rd = r.rdr_share ?? 0;

  return (
    <div className="max-w-[1440px] mx-auto space-y-8">
      <section className="flex items-end justify-between flex-wrap gap-3">
        <div className="space-y-1">
          <p className="font-label-mono text-label-mono text-on-surface-variant uppercase">Monthly report · by response deadline · RDR-adjusted</p>
          <h2 className="font-display-lg text-[40px] leading-none text-on-surface font-bold tracking-tight">Reports</h2>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/reports?month=${prevYm}`} className="w-10 h-10 flex items-center justify-center rounded-lg bg-surface-container-high border border-outline-variant text-on-surface hover:bg-surface-container-highest"><span className="material-symbols-outlined">chevron_left</span></Link>
          <span className="font-label-mono text-body-md text-on-surface px-2 min-w-[120px] text-center">{monthLabel}</span>
          {canGoNext ? (
            <Link href={`/reports?month=${nextYm}`} className="w-10 h-10 flex items-center justify-center rounded-lg bg-surface-container-high border border-outline-variant text-on-surface hover:bg-surface-container-highest"><span className="material-symbols-outlined">chevron_right</span></Link>
          ) : (
            <span className="w-10 h-10 flex items-center justify-center rounded-lg border border-outline-variant text-on-surface-variant/30"><span className="material-symbols-outlined">chevron_right</span></span>
          )}
        </div>
      </section>

      {/* Win / loss / RDR headline */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <Tile label="Win rate (contested)" value={`${r.win_rate ?? 0}%`} sub={`${r.won ?? 0}W · ${r.contested_lost ?? 0}L · RDR excluded`} tone="primary" />
        <Tile label="Loss rate (contested)" value={`${r.loss_rate ?? 0}%`} sub="of cases fought" tone="error" />
        <Tile label="RDR auto-refunds" value={r.rdr_lost ?? 0} sub={`$${money(r.rdr_value ?? 0)} · ${rd}% of decided`} tone="amber" />
        <Tile label="Received" value={r.received ?? 0} sub={`${r.submitted ?? 0} submitted · ${r.open ?? 0} open`} />
        <Tile label="Lost value (contested)" value={`$${money(r.lost_value ?? 0)}`} tone="error" />
        <Tile label="At risk" value={`$${money(r.at_risk ?? 0)}`} sub={`${fmtDuration(r.avg_handle_seconds)} avg handle`} />
      </section>

      {/* Outcome mix bar */}
      <section className="glass-card inner-stroke rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <p className="font-label-mono text-[10px] uppercase tracking-wider text-on-surface-variant">Outcome of decided disputes ({(r.won ?? 0) + (r.lost ?? 0)})</p>
          <p className="text-[12px] text-on-surface-variant">Naive win rate (RDR counted as loss): <span className="text-on-surface font-bold">{r.win_rate_naive ?? 0}%</span></p>
        </div>
        <div className="flex h-4 rounded-full overflow-hidden bg-surface-container">
          <div className="bg-primary" style={{ width: `${won}%` }} title={`Won ${won}%`} />
          <div className="bg-error/70" style={{ width: `${cl}%` }} title={`Fought & lost ${cl}%`} />
          <div className="bg-[#f5b445]" style={{ width: `${rd}%` }} title={`RDR auto-refund ${rd}%`} />
        </div>
        <div className="flex flex-wrap gap-4 text-[12px]">
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-primary" /> Won {won}%</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-error/70" /> Fought &amp; lost {cl}%</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-[#f5b445]" /> RDR auto-refund {rd}%</span>
        </div>
      </section>

      {/* Alerts / prevention cost */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Tile label="Early alerts" value={(r.alerts ?? 0).toLocaleString()} sub="pre-dispute warnings" tone="amber" />
        <Tile label="Alert fees" value={`$${money(r.alerts_fee_usd ?? 0)}`} sub={`${r.alerts_fee_count ?? 0} × $29`} tone="error" />
        <Tile label="RDR alerts" value={(r.alerts_by_type?.dispute_rdr ?? 0).toLocaleString()} sub="dispute_rdr type" />
        <Tile label="Fraud alerts" value={(r.alerts_by_type?.fraud ?? 0).toLocaleString()} sub="fraud type" />
      </section>

      {/* By store */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2"><span className="material-symbols-outlined text-primary">store</span><h3 className="font-headline-md text-body-lg font-bold">By store</h3></div>
          <ReportExport label="Export stores" filename={`report-${selectedYm}-by-store.csv`} rows={byStore} />
        </div>
        <Table cols={["Store", "Received", "Submitted", "Won", "Lost (fought)", "RDR", "Win %", "At risk"]}
          rows={byStore.map((s) => [s.store, s.received, s.submitted, s.won, s.contested_lost, s.rdr_lost, `${s.win_rate ?? 0}%`, `$${money(s.at_risk)}`])} />
      </section>

      {/* By reason */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2"><span className="material-symbols-outlined text-primary">label</span><h3 className="font-headline-md text-body-lg font-bold">By reason code</h3></div>
          <ReportExport label="Export reasons" filename={`report-${selectedYm}-by-reason.csv`} rows={byReason} />
        </div>
        <Table cols={["Reason", "Count", "Won", "Lost (fought)", "RDR", "Win %"]}
          rows={byReason.map((r2) => [r2.reason, r2.count, r2.won, r2.contested_lost, r2.rdr_lost, `${r2.win_rate ?? 0}%`])} />
      </section>

      {/* By agent */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2"><span className="material-symbols-outlined text-primary">group</span><h3 className="font-headline-md text-body-lg font-bold">By agent</h3><span className="text-[12px] text-on-surface-variant">answered this month</span></div>
          <ReportExport label="Export agents" filename={`report-${selectedYm}-by-agent.csv`} rows={byAgent} />
        </div>
        <Table cols={["Agent", "Answered", "Submitted", "Won", "Lost (fought)", "Win %", "Avg handle"]}
          rows={byAgent.map((a) => [a.agent, a.answered, a.submitted, a.won, a.contested_lost, `${a.win_rate ?? 0}%`, fmtDuration(a.avg_handle_seconds)])} />
      </section>

      {/* Evidence quality (AI audit of submitted documents) */}
      {(ev?.total_audited ?? 0) > 0 && (
        <>
          <section className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <Tile label="Docs audited" value={ev.total_audited} sub="cases AI-reviewed" />
            <Tile label="Avg evidence score" value={`${ev.avg_score ?? 0}/5`} tone={(ev.avg_score ?? 0) >= 3 ? "primary" : "error"} />
            <Tile label="Self-defeating" value={`${ev.self_defeating_pct ?? 0}%`} sub="docs that hurt our case" tone="error" />
          </section>
          <section className="space-y-3">
            <div className="flex items-center gap-2"><span className="material-symbols-outlined text-primary">fact_check</span><h3 className="font-headline-md text-body-lg font-bold">Evidence quality by store</h3></div>
            <Table cols={["Store", "Audited", "Avg score", "Self-defeating", "Self-defeating %"]}
              rows={evByStore.map((e) => [e.store ?? "—", e.audited, `${e.avg_score ?? 0}/5`, e.self_defeating, `${e.self_defeating_pct ?? 0}%`])} />
          </section>
          <section className="space-y-3">
            <div className="flex items-center gap-2"><span className="material-symbols-outlined text-primary">group</span><h3 className="font-headline-md text-body-lg font-bold">Evidence quality by agent</h3></div>
            <Table cols={["Agent", "Audited", "Avg score", "Self-defeating", "Self-defeating %"]}
              rows={evByAgent.map((e) => [e.agent ?? "—", e.audited, `${e.avg_score ?? 0}/5`, e.self_defeating, `${e.self_defeating_pct ?? 0}%`])} />
          </section>
        </>
      )}
    </div>
  );
}

function Table({ cols, rows }: { cols: string[]; rows: (string | number)[][] }) {
  return (
    <div className="glass-card inner-stroke rounded-xl overflow-x-auto">
      <table className="w-full text-body-md">
        <thead>
          <tr className="border-b border-outline-variant">
            {cols.map((c, i) => (
              <th key={c} className={`font-label-mono text-[10px] uppercase tracking-wider text-on-surface-variant px-4 py-3 ${i === 0 ? "text-left" : "text-right"}`}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={cols.length} className="px-4 py-8 text-center text-on-surface-variant">No data this month.</td></tr>}
          {rows.map((row, ri) => (
            <tr key={ri} className="border-b border-outline-variant/50 last:border-0 hover:bg-surface-container-high/40">
              {row.map((cell, ci) => (
                <td key={ci} className={`px-4 py-3 ${ci === 0 ? "text-left text-on-surface font-medium" : "text-right text-on-surface-variant"}`}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

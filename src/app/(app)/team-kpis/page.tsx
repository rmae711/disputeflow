import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import { fmtDuration } from "@/lib/format";

export const dynamic = "force-dynamic";

type Tone = "green" | "amber" | "red" | "muted";
const TONE: Record<Tone, string> = {
  green: "text-primary border-primary/30 bg-primary/[0.06]",
  amber: "text-amber-500 border-amber-400/30 bg-amber-400/[0.06]",
  red: "text-error border-error/30 bg-error/[0.06]",
  muted: "text-on-surface-variant border-outline-variant bg-surface-container/40",
};
const DOT: Record<Tone, string> = { green: "bg-primary", amber: "bg-amber-400", red: "bg-error", muted: "bg-on-surface-variant/40" };

// higher-is-better / lower-is-better status vs target thresholds
function statusHigher(v: number | null, good: number, warn: number): Tone {
  if (v == null) return "muted";
  return v >= good ? "green" : v >= warn ? "amber" : "red";
}
function statusLower(v: number | null, good: number, warn: number): Tone {
  if (v == null) return "muted";
  return v <= good ? "green" : v <= warn ? "amber" : "red";
}

function Tile({ label, value, target, tone, note }: { label: string; value: string; target?: string; tone: Tone; note?: string }) {
  return (
    <div className={`rounded-xl border p-4 ${TONE[tone]}`}>
      <div className="flex items-center gap-1.5">
        <span className={`w-1.5 h-1.5 rounded-full ${DOT[tone]}`} />
        <p className="text-[11px] uppercase tracking-wider text-on-surface-variant">{label}</p>
      </div>
      <p className="text-[28px] leading-tight font-bold mt-1">{value}</p>
      <div className="flex items-center justify-between gap-2 mt-0.5">
        {target ? <p className="text-[11px] text-on-surface-variant">target {target}</p> : <span />}
        {note && <p className="text-[10px] text-on-surface-variant/70">{note}</p>}
      </div>
    </div>
  );
}
function Placeholder({ label, target, awaiting }: { label: string; target?: string; awaiting: string }) {
  return (
    <div className="rounded-xl border border-dashed border-outline-variant bg-surface-container/30 p-4">
      <p className="text-[11px] uppercase tracking-wider text-on-surface-variant">{label}</p>
      <p className="text-[15px] font-bold text-on-surface-variant/70 mt-2">—</p>
      <p className="text-[10px] text-on-surface-variant/70 mt-1">{target ? `target ${target} · ` : ""}awaiting {awaiting}</p>
    </div>
  );
}
function LayerHead({ n, title, purpose, weight }: { n: number; title: string; purpose: string; weight: string }) {
  return (
    <div className="flex items-end justify-between gap-3 flex-wrap">
      <div>
        <p className="font-label-mono text-[11px] uppercase text-on-surface-variant">Layer {n}</p>
        <h3 className="font-headline-md text-body-lg font-bold text-on-surface">{title}</h3>
        <p className="text-[12px] text-on-surface-variant">{purpose}</p>
      </div>
      <span className="font-label-mono text-[12px] font-bold px-2.5 py-1 rounded-full border border-primary/30 text-primary bg-primary/10">weight {weight}</span>
    </div>
  );
}

const pct = (v: number | null | undefined) => (v == null ? "—" : `${v}%`);

export default async function TeamKpis() {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login");
  if (!ctx.isManager) redirect("/queue");

  const [{ data }, { data: mtd }] = await Promise.all([
    ctx.supabase.rpc("team_kpis"),
    ctx.supabase.rpc("agent_kpis_mtd"),
  ]);
  const so = (data?.store_outcome ?? {}) as Record<string, number | null>;
  const q = (data?.quality ?? {}) as Record<string, number | null>;
  type MtdAgent = {
    agent_id: string; name: string | null; answered: number; submitted: number; won: number; contested_lost: number;
    win_rate: number | null; on_time_pct: number | null; avg_handle_seconds: number | null;
    days_worked: number; hours_worked: number; cases_per_day: number; assigned_open: number; overdue: number;
  };
  const mtdMonth = (mtd?.month as string) ?? "";
  const mtdThrough = (mtd?.through as string) ?? "";
  const agents = ((mtd?.agents ?? []) as MtdAgent[]).filter((a) => a.answered > 0 || a.assigned_open > 0 || a.days_worked > 0);

  const missedTone: Tone = so.missed_deadline_rate_30d == null ? "muted" : so.missed_deadline_rate_30d === 0 ? "green" : so.missed_deadline_rate_30d <= 1 ? "amber" : "red";

  return (
    <div className="max-w-[1440px] mx-auto space-y-8">
      <section className="flex items-end justify-between flex-wrap gap-3">
        <div className="space-y-1">
          <p className="font-label-mono text-label-mono text-on-surface-variant uppercase">Wei dropshipping · Whop</p>
          <h2 className="font-display-lg text-[40px] leading-none text-on-surface font-bold tracking-tight">Team KPIs</h2>
        </div>
        <p className="text-[12px] text-on-surface-variant max-w-sm text-right">Live from CaseFlow. Cost &amp; QA-audit metrics show as placeholders until their inputs are wired.</p>
      </section>

      {/* Layer 1 — Store Outcome */}
      <section className="space-y-3">
        <LayerHead n={1} title="Store Outcome" purpose="Overall business result" weight="40%" />
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
          <Tile label="Win rate" value={pct(so.win_rate)} target="≥40%" tone={statusHigher(so.win_rate, 40, 25)} note={`${so.won ?? 0}W · ${so.lost ?? 0}L`} />
          <Tile label="Days of queue" value={so.days_of_queue == null ? "—" : `${so.days_of_queue}d`} target="≤5d" tone={statusLower(so.days_of_queue, 5, 8)} note={`${so.open_cases ?? 0} open · ${so.avg_daily_closures ?? 0}/day`} />
          <Tile label="Backlog age (≤48h)" value={pct(so.backlog_age_pct)} target="≤10%" tone={statusLower(so.backlog_age_pct, 10, 20)} note={`${so.near_deadline_48h ?? 0} cases`} />
          <Tile label="Missed-deadline (30d)" value={pct(so.missed_deadline_rate_30d)} target="0%" tone={missedTone} />
          <Tile label="Response SLA (30d)" value={pct(so.response_sla_30d)} target="100%" tone={statusHigher(so.response_sla_30d, 98, 95)} />
          <Tile label="Evidence readiness" value={pct(so.evidence_readiness_pct)} target="90%" tone={statusHigher(so.evidence_readiness_pct, 90, 70)} note={`${so.ready ?? 0}/${so.eligible ?? 0} open`} />
          <Tile label="Gross recovery" value={pct(so.gross_recovery_rate)} target="≥40%" tone={statusHigher(so.gross_recovery_rate, 40, 25)} note="before fees" />
          <Placeholder label="Net recovery rate" target="≥40%" awaiting="Whop fee % + platform cost" />
        </div>
      </section>

      {/* Layer 2 — Agent scorecard (month to date) */}
      <section className="space-y-3">
        <LayerHead n={2} title="Dispute agent scorecard" purpose="What each agent directly controls" weight="40%" />
        <div className="flex items-center gap-2">
          <span className="font-label-mono text-[11px] uppercase px-2 py-1 rounded-full border border-primary/30 text-primary bg-primary/10">Month to date · {mtdMonth}</span>
          {mtdThrough && <span className="text-[11px] text-on-surface-variant">through {new Date(mtdThrough + "T00:00:00+08:00").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "Asia/Manila" })}</span>}
        </div>
        <div className="glass-card inner-stroke rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left min-w-[860px]">
              <thead>
                <tr className="border-b border-outline-variant text-[11px] uppercase tracking-wider text-on-surface-variant">
                  <th className="px-4 py-3 font-medium">Agent</th>
                  <th className="px-4 py-3 font-medium text-right">Answered</th>
                  <th className="px-4 py-3 font-medium text-right">Submitted</th>
                  <th className="px-4 py-3 font-medium text-right">Win % <span className="normal-case text-on-surface-variant/60">(contested)</span></th>
                  <th className="px-4 py-3 font-medium text-right">On-time %</th>
                  <th className="px-4 py-3 font-medium text-right">Avg handle</th>
                  <th className="px-4 py-3 font-medium text-right">Cases/day</th>
                  <th className="px-4 py-3 font-medium text-right">Hours</th>
                  <th className="px-4 py-3 font-medium text-right">Open</th>
                  <th className="px-4 py-3 font-medium text-right">Overdue</th>
                </tr>
              </thead>
              <tbody>
                {agents.length === 0 ? (
                  <tr><td colSpan={10} className="px-4 py-6 text-center text-on-surface-variant">No agent activity this month.</td></tr>
                ) : agents.map((a) => (
                  <tr key={a.agent_id} className="border-b border-outline-variant/50 last:border-0 hover:bg-surface-container-high/40">
                    <td className="px-4 py-3 font-semibold text-on-surface">{a.name || "Agent"}</td>
                    <td className="px-4 py-3 text-right text-on-surface">{a.answered}</td>
                    <td className="px-4 py-3 text-right text-on-surface-variant">{a.submitted}</td>
                    <td className={`px-4 py-3 text-right font-bold ${a.win_rate == null ? "text-on-surface-variant" : a.win_rate >= 40 ? "text-primary" : a.win_rate >= 25 ? "text-amber-500" : "text-error"}`} title={a.win_rate == null ? "no decided cases yet" : `${a.won}W · ${a.contested_lost}L`}>{a.win_rate == null ? "—" : `${a.win_rate}%`}</td>
                    <td className={`px-4 py-3 text-right font-bold ${a.on_time_pct == null ? "text-on-surface-variant" : a.on_time_pct >= 98 ? "text-primary" : a.on_time_pct >= 90 ? "text-amber-500" : "text-error"}`}>{a.on_time_pct == null ? "—" : `${a.on_time_pct}%`}</td>
                    <td className="px-4 py-3 text-right text-on-surface-variant">{a.avg_handle_seconds ? fmtDuration(a.avg_handle_seconds) : "—"}</td>
                    <td className="px-4 py-3 text-right text-on-surface-variant">{a.cases_per_day}</td>
                    <td className="px-4 py-3 text-right text-on-surface-variant">{a.hours_worked}h<span className="text-[10px] text-on-surface-variant/60"> · {a.days_worked}d</span></td>
                    <td className="px-4 py-3 text-right text-on-surface">{a.assigned_open}</td>
                    <td className={`px-4 py-3 text-right font-bold ${a.overdue > 0 ? "text-error" : "text-on-surface-variant"}`}>{a.overdue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <p className="text-[11px] text-on-surface-variant/70">Win % is contested (RDR auto-refunds excluded) on the agent&apos;s decided cases this month — small samples early in the month; most answered cases are still pending a bank ruling. Hours are net paid (lunch + over-break excluded).</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Placeholder label="Evidence-pack quality" target="≥85/100" awaiting="QA scorecard" />
          <Placeholder label="Representment accuracy" target="85%" awaiting="decision audit" />
          <Placeholder label="Net recovery / agent" target="40%" awaiting="fees + labor cost" />
          <Placeholder label="Cost per €1 recovered" target="≤€0.30" awaiting="labor €/hr (hours from shift clock)" />
        </div>
      </section>

      {/* Layer 3 — Quality & compliance */}
      <section className="space-y-3">
        <LayerHead n={3} title="Quality &amp; compliance" purpose="Prevents rushing, bad decisions, missed deadlines" weight="20%" />
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
          <Tile label="CS SOP compliance" value={pct(q.sop_compliance_pct)} target="≥90%" tone={statusHigher(q.sop_compliance_pct, 90, 70)} note={`${q.sop_audited ?? 0} audited · ${q.sop_failed ?? 0} failed`} />
          <Tile label="On-time submission" value={pct(so.response_sla_30d)} target="100%" tone={statusHigher(so.response_sla_30d, 98, 95)} />
          <Placeholder label="Decision accuracy" target="85%" awaiting="representment audit" />
          <Placeholder label="Evidence utilization" target="90%" awaiting="case audit" />
        </div>
        <p className="text-[11px] text-on-surface-variant/70">CS SOP compliance is the share of audited cases where CS followed the SOP (run &quot;Audit CS handling&quot; on a case). Low counts mean few audits yet, not necessarily poor quality.</p>
      </section>
    </div>
  );
}

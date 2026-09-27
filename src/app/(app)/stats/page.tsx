import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fmtDuration } from "@/lib/format";

export const dynamic = "force-dynamic";

type Kpi = { agent_id: string; active: number; overdue: number; submitted: number; won: number; lost: number; win_rate: number | null; avg_handle_seconds: number | null; on_time_pct: number | null; answered: number | null; answered_7d: number | null; cases_per_hour: number | null; answered_whop: number | null; answered_whop_7d: number | null };
type Week = { week_start: string; answered: number; avg_handle_seconds: number | null };

function Tile({ label, value, sub, tone }: { label: string; value: string | number; sub?: string; tone?: "primary" | "error" }) {
  const cls = tone === "error" ? "text-error" : tone === "primary" ? "text-primary" : "text-on-surface";
  return (
    <div className="glass-card inner-stroke rounded-xl p-5">
      <p className="font-label-mono text-[10px] uppercase tracking-wider text-on-surface-variant">{label}</p>
      <p className={`text-3xl font-bold mt-1 ${cls}`}>{value}</p>
      {sub && <p className="text-[12px] text-on-surface-variant mt-0.5">{sub}</p>}
    </div>
  );
}

export default async function MyStats() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("id, display_name").eq("user_id", user.id).maybeSingle();
  if (!profile?.id) redirect("/queue");

  const [{ data: kpiRows }, { data: weekRows }] = await Promise.all([
    supabase.rpc("agent_kpis"),
    supabase.rpc("agent_kpi_weeks", { p_agent: profile.id, p_weeks: 8 }),
  ]);
  const k = ((kpiRows ?? []) as Kpi[]).find((r) => r.agent_id === profile.id) ?? null;
  const weeks = (weekRows ?? []) as Week[];
  const maxW = Math.max(1, ...weeks.map((w) => w.answered));

  return (
    <div className="max-w-[1000px] mx-auto space-y-6">
      <section className="space-y-1">
        <p className="font-label-mono text-label-mono text-on-surface-variant uppercase">My performance</p>
        <h2 className="font-display-lg text-[40px] leading-none text-on-surface font-bold tracking-tight">My Stats</h2>
        <p className="text-body-md text-on-surface-variant">{profile.display_name}</p>
      </section>

      <section className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <Tile label="Answered this week" value={k?.answered_7d ?? 0} sub={`${k?.answered ?? 0} all-time`} tone="primary" />
        <Tile label="Avg time to answer" value={fmtDuration(k?.avg_handle_seconds)} sub="assigned → submitted" />
        <Tile label="Cases / hour" value={k?.cases_per_hour ?? 0} sub="per active handling hour" />
        <Tile label="Win rate" value={`${k?.win_rate ?? 0}%`} sub={`${k?.won ?? 0}W · ${k?.lost ?? 0}L`} tone="primary" />
        <Tile label="On-time %" value={`${k?.on_time_pct ?? 0}%`} sub="answered before deadline" />
        <Tile label="Answered in Whop" value={k?.answered_whop_7d ?? 0} sub={`${k?.answered_whop ?? 0} all-time · counts in stats`} />
        <Tile label="Open now" value={k?.active ?? 0} sub={`${k?.overdue ?? 0} overdue`} tone={(k?.overdue ?? 0) > 0 ? "error" : undefined} />
      </section>

      <section className="glass-card inner-stroke rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">bar_chart</span>
          <h3 className="font-headline-md text-body-lg font-bold">Cases answered per week</h3>
        </div>
        {weeks.length === 0 ? (
          <p className="text-body-md text-on-surface-variant">No answered cases yet — your weekly throughput will chart here as you work cases.</p>
        ) : (
          <div className="flex items-end gap-3 h-44 pt-2">
            {weeks.map((w) => (
              <div key={w.week_start} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                <span className="text-[12px] font-bold text-on-surface">{w.answered}</span>
                <div className="w-full bg-primary/80 rounded-t" style={{ height: `${Math.max(4, (w.answered / maxW) * 130)}px` }} title={`${w.answered} answered · avg ${fmtDuration(w.avg_handle_seconds)}`} />
                <span className="text-[10px] text-on-surface-variant truncate w-full text-center">{new Date(w.week_start).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

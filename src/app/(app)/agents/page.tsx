import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth";
import { fmtDuration } from "@/lib/format";

export const dynamic = "force-dynamic";

type Kpi = {
  agent_id: string;
  display_name: string | null;
  active: number;
  overdue: number;
  submitted: number;
  won: number;
  lost: number;
  win_rate: number | null;
  avg_handle_seconds: number | null;
  cases_per_hour: number | null;
  answered_7d: number | null;
  answered_whop: number | null;
};

// Server action: assign up to 10 unassigned open disputes in the agent's routed
// stores to that agent. Manager-only (enforced by RLS on the update).
async function assignAction(formData: FormData) {
  "use server";
  const agentId = String(formData.get("agentId") || "");
  if (!agentId) return;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  // Don't route new work to unavailable agents.
  const { data: prof } = await supabase.from("profiles").select("available").eq("id", agentId).maybeSingle();
  if (prof && prof.available === false) return;

  // Nearest-deadline cases across ALL stores (agents cover every store).
  const { data: picks } = await supabase
    .from("disputes")
    .select("id")
    .eq("status", "needs_response")
    .is("assigned_agent_id", null)
    .order("response_deadline", { ascending: true, nullsFirst: false })
    .limit(10);

  const ids = (picks ?? []).map((p) => p.id);
  if (ids.length > 0) {
    await supabase
      .from("disputes")
      .update({ assigned_agent_id: agentId, assigned_at: new Date().toISOString() })
      .in("id", ids);
  }
  revalidatePath("/agents");
  revalidatePath("/");
}

// Server action: return an agent's open cases to the unassigned pool (agent off today).
async function unassignAgentAction(formData: FormData) {
  "use server";
  const agentId = String(formData.get("agentId") || "");
  if (!agentId) return;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.rpc("unassign_agent", { p_agent_id: agentId });
  revalidatePath("/agents");
  revalidatePath("/");
}

// Server action: toggle an agent's availability for new case assignment. Manager-only
// (enforced in set_agent_available). Unavailable agents keep current cases but get no new work.
async function toggleAvailableAction(formData: FormData) {
  "use server";
  const agentId = String(formData.get("agentId") || "");
  const next = formData.get("next") === "1";
  if (!agentId) return;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.rpc("set_agent_available", { p_agent_id: agentId, p_available: next });
  revalidatePath("/agents");
  revalidatePath("/");
}

// Server action: distribute unassigned cases across available agents, up to 30
// new assignments each per day (respects routing + availability). Manager-only.
async function autoAssignAllAction() {
  "use server";
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.rpc("auto_assign_daily", {}); // uses the configured per-agent cap
  revalidatePath("/agents");
  revalidatePath("/");
}

export default async function AgentsPage() {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login");
  if (!ctx.isManager) redirect("/queue");
  const supabase = ctx.supabase;

  const [{ data: agentRoles }, { data: routes }, { data: kpiRows }, unassignedRes, { data: shiftRows }] = await Promise.all([
    supabase.from("user_roles").select("user_id").eq("role", "agent"),
    supabase.from("agent_stores").select("agent_id, store:stores(slug)"),
    supabase.rpc("agent_kpis"),
    supabase.from("disputes").select("id", { count: "exact", head: true }).eq("status", "needs_response").is("assigned_agent_id", null),
    supabase.rpc("shifts_today"),
  ]);
  type Shift = { agent_id: string; display_name: string | null; first_in: string; last_out: string | null; active: boolean; on_break: boolean; worked_seconds: number; break_seconds: number; unpaid_break_seconds: number };
  const shifts = (shiftRows ?? []) as Shift[];
  const { data: weekRows } = await supabase.rpc("weekly_hours");
  const weekByAgent = new Map<string, number>();
  for (const w of (weekRows ?? []) as { agent_id: string; worked_seconds: number }[]) weekByAgent.set(w.agent_id, Number(w.worked_seconds));

  const agentUserIds = (agentRoles ?? []).map((r) => r.user_id);
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name, user_id, status, available")
    .in("user_id", agentUserIds.length ? agentUserIds : ["00000000-0000-0000-0000-000000000000"]);

  const routesByAgent = new Map<string, string[]>();
  type RouteRow = { agent_id: string; store: { slug: string } | { slug: string }[] | null };
  for (const r of (routes ?? []) as unknown as RouteRow[]) {
    const arr = routesByAgent.get(r.agent_id) ?? [];
    const s = Array.isArray(r.store) ? r.store[0] : r.store;
    if (s?.slug) arr.push(s.slug);
    routesByAgent.set(r.agent_id, arr);
  }
  const kpiByAgent = new Map<string, Kpi>();
  for (const k of (kpiRows ?? []) as Kpi[]) kpiByAgent.set(k.agent_id, k);

  const agents = (profiles ?? []).sort((a, b) => (a.display_name || "").localeCompare(b.display_name || ""));
  const unassigned = unassignedRes.count ?? 0;

  return (
    <div className="max-w-[1440px] mx-auto space-y-6">
      <section className="flex items-end justify-between flex-wrap gap-3">
        <div className="space-y-1">
          <p className="font-label-mono text-label-mono text-on-surface-variant uppercase">Team</p>
          <h2 className="font-display-lg text-[40px] leading-none text-on-surface font-bold tracking-tight">Agents</h2>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="glass-card inner-stroke rounded-xl px-5 py-3 flex items-center gap-3">
            <span className="material-symbols-outlined text-primary">inbox</span>
            <div>
              <p className="text-2xl font-bold text-on-surface leading-none">{unassigned}</p>
              <p className="text-[12px] text-on-surface-variant">unassigned · needs response</p>
            </div>
          </div>
          <form action={autoAssignAllAction}>
            <button
              type="submit"
              className="bg-primary/10 text-primary border border-primary/25 px-5 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-primary/20 transition-all active:scale-95"
              title="Distribute unassigned cases across available agents, up to 30 new each per day"
            >
              <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
              Auto-assign today
            </button>
          </form>
        </div>
      </section>

      {/* Who's on shift today */}
      <section className="glass-card inner-stroke rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">schedule</span>
          <h3 className="font-headline-md text-body-lg font-bold">Clocked in today</h3>
          <span className="font-label-mono text-[11px] uppercase px-2 py-0.5 rounded-full border border-outline-variant text-on-surface-variant">
            {shifts.filter((s) => s.active).length} active · {shifts.length} total
          </span>
        </div>
        {shifts.length === 0 ? (
          <p className="text-body-md text-on-surface-variant">No one has clocked in yet today.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {shifts.map((s) => {
              const inT = new Date(s.first_in).toLocaleTimeString("en-US", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit" });
              const overBreak = Number(s.unpaid_break_seconds) > 0;
              const dotCls = s.on_break ? "bg-amber-400 animate-pulse" : s.active ? "bg-primary animate-pulse" : "bg-on-surface-variant/40";
              const status = s.on_break ? " · on break" : s.active ? " so far" : " · out";
              return (
                <div key={s.agent_id} className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 ${overBreak ? "bg-error/[0.07] border-error/30" : s.on_break ? "bg-amber-400/[0.07] border-amber-400/25" : s.active ? "bg-primary/[0.07] border-primary/25" : "bg-surface-container border-outline-variant"}`}>
                  <span className={`w-2 h-2 rounded-full ${overBreak ? "bg-error" : dotCls}`} />
                  <div className="leading-tight">
                    <p className="text-on-surface font-semibold text-[13px] flex items-center gap-1.5">
                      {s.display_name || "Agent"}
                      {overBreak && <span className="font-label-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-error/15 text-error border border-error/30">over-break</span>}
                    </p>
                    <p className="text-[11px] text-on-surface-variant">
                      in {inT} · {fmtDuration(Math.round(s.worked_seconds))}{status}
                      {Number(s.break_seconds) > 0 && (
                        <span className={overBreak ? "text-error" : "text-on-surface-variant"}> · break {fmtDuration(Math.round(s.break_seconds))}{overBreak ? ` (${fmtDuration(Math.round(s.unpaid_break_seconds))} unpaid)` : ""}</span>
                      )}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {agents.map((a) => {
          const k = kpiByAgent.get(a.id);
          const stores = routesByAgent.get(a.id) ?? [];
          const available = a.available !== false;
          const canAssign = available;
          return (
            <div key={a.id} className={`glass-card inner-stroke rounded-xl p-6 space-y-5 ${available ? "" : "opacity-70"}`}>
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-primary/15 border border-primary/25 flex items-center justify-center">
                  <span className="font-bold text-primary text-body-lg">{(a.display_name || "?").slice(0, 1)}</span>
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-on-surface truncate">{a.display_name}</p>
                  <p className="text-[12px] text-on-surface-variant capitalize">{a.status}</p>
                </div>
                <span
                  className={`ml-auto font-label-mono text-[10px] uppercase px-2 py-1 rounded ${
                    available ? "bg-primary/10 text-primary" : "bg-error/10 text-error"
                  }`}
                >
                  {available ? "Available" : "Unavailable"}
                </span>
              </div>

              {/* Routing */}
              <div className="flex flex-wrap gap-1.5">
                {stores.length ? (
                  stores.map((s) => (
                    <span key={s} className="font-label-mono text-[10px] px-2 py-0.5 rounded-full bg-secondary/10 text-secondary border border-secondary/20">
                      {s}
                    </span>
                  ))
                ) : (
                  <span className="text-[12px] text-on-surface-variant/60">No stores routed</span>
                )}
              </div>

              {/* KPIs */}
              <div className="grid grid-cols-3 gap-y-4 gap-x-2 text-center">
                <Metric label="Active" value={k?.active ?? 0} />
                <Metric label="Overdue" value={k?.overdue ?? 0} tone={(k?.overdue ?? 0) > 0 ? "error" : undefined} />
                <Metric label="Win %" value={k?.win_rate ?? 0} suffix="%" tone="primary" />
                <Metric label="Avg answer" value={fmtDuration(k?.avg_handle_seconds)} />
                <Metric label="Cases / hr" value={k?.cases_per_hour ?? 0} />
                <Metric label="This wk" value={k?.answered_7d ?? 0} />
                <Metric label="In Whop" value={k?.answered_whop ?? 0} />
                <Metric label="Hrs / wk" value={fmtDuration(weekByAgent.get(a.id) ?? 0)} tone="primary" />
              </div>

              {/* Assign + availability toggle */}
              <div className="space-y-2">
                <form action={assignAction}>
                  <input type="hidden" name="agentId" value={a.id} />
                  <button
                    type="submit"
                    disabled={!canAssign}
                    className="w-full py-2.5 rounded-lg font-bold text-body-md flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed bg-primary/10 text-primary hover:bg-primary/20"
                  >
                    <span className="material-symbols-outlined text-[18px]">assignment_ind</span>
                    {available ? "Assign 10 cases" : "Unavailable — no new cases"}
                  </button>
                </form>
                <div className="flex gap-2">
                  <form action={toggleAvailableAction} className="flex-1">
                    <input type="hidden" name="agentId" value={a.id} />
                    <input type="hidden" name="next" value={available ? "0" : "1"} />
                    <button
                      type="submit"
                      className="w-full py-2 rounded-lg font-label-mono text-[11px] uppercase tracking-wider transition-all active:scale-95 border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high"
                    >
                      {available ? "Mark unavailable" : "Mark available"}
                    </button>
                  </form>
                  <form action={unassignAgentAction} className="flex-1">
                    <input type="hidden" name="agentId" value={a.id} />
                    <button
                      type="submit"
                      disabled={(k?.active ?? 0) === 0}
                      className="w-full py-2 rounded-lg font-label-mono text-[11px] uppercase tracking-wider transition-all active:scale-95 border border-error/25 text-error hover:bg-error/10 disabled:opacity-40 disabled:cursor-not-allowed"
                      title="Return this agent's open cases to the unassigned pool"
                    >
                      Unassign {k?.active ?? 0}
                    </button>
                  </form>
                </div>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}

function Metric({
  label,
  value,
  suffix = "",
  tone,
}: {
  label: string;
  value: number | string;
  suffix?: string;
  tone?: "error" | "primary";
}) {
  const cls = tone === "error" ? "text-error" : tone === "primary" ? "text-primary" : "text-on-surface";
  return (
    <div className="space-y-1">
      <p className={`text-xl font-bold ${cls}`}>
        {value}
        {suffix}
      </p>
      <p className="font-label-mono text-[9px] text-on-surface-variant uppercase tracking-wide">{label}</p>
    </div>
  );
}

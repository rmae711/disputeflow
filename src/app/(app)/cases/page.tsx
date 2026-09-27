import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { deadlineLabel, money, textClass, STATUS_META } from "@/lib/format";
import AssignCase, { type AgentOpt } from "@/components/AssignCase";

export const dynamic = "force-dynamic";

type Case = {
  id: string;
  order_id: string | null;
  order_number: string | null;
  customer_name: string | null;
  customer_email: string | null;
  claim_amount: number | null;
  reason_code: string | null;
  response_deadline: string | null;
  status: string;
  store: string | null;
  tags: string[] | null;
  assigned_agent_id: string | null;
};

const FILTERS: { key: string; label: string }[] = [
  { key: "open", label: "Open" },
  { key: "overdue", label: "Overdue" },
  { key: "under_review", label: "Under review" },
  { key: "won", label: "Won" },
  { key: "lost", label: "Lost" },
  { key: "closed", label: "Closed" },
  { key: "all", label: "All" },
];

export default async function Cases({ searchParams }: { searchParams: Promise<{ status?: string; tag?: string }> }) {
  const { status: rawStatus, tag } = await searchParams;
  const status = FILTERS.some((f) => f.key === rawStatus) ? (rawStatus as string) : "open";

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("id, department").eq("user_id", user.id).maybeSingle();
  const isManager = profile?.department?.toLowerCase() === "management";

  let q = supabase
    .from("disputes")
    .select("id, order_id, order_number, customer_name, customer_email, claim_amount, reason_code, response_deadline, status, store, tags, assigned_agent_id")
    .order("response_deadline", { ascending: true, nullsFirst: false })
    .limit(300);
  if (!isManager && profile?.id) q = q.eq("assigned_agent_id", profile.id);
  if (tag) q = q.contains("tags", [tag]);

  const nowIso = new Date().toISOString();
  if (status === "open") q = q.in("status", ["needs_response", "in_progress"]);
  else if (status === "overdue") q = q.eq("status", "needs_response").lt("response_deadline", nowIso);
  else if (status === "under_review") q = q.eq("status", "submitted");
  else if (status === "won") q = q.eq("status", "won");
  else if (status === "lost") q = q.eq("status", "lost");
  else if (status === "closed") q = q.eq("status", "closed");
  // "all" → no status filter

  const { data } = await q;
  const cases = (data ?? []) as Case[];

  // Managers can assign each case to an agent.
  let agentOpts: AgentOpt[] = [];
  if (isManager) {
    const { data: roleRows } = await supabase.from("user_roles").select("user_id").eq("role", "agent");
    const uids = (roleRows ?? []).map((r) => r.user_id);
    const { data: profs } = await supabase
      .from("profiles")
      .select("id, display_name, available")
      .in("user_id", uids.length ? uids : ["00000000-0000-0000-0000-000000000000"]);
    agentOpts = ((profs ?? []) as AgentOpt[]).sort((a, b) => (a.display_name || "").localeCompare(b.display_name || ""));
  }

  return (
    <div className="max-w-[1100px] mx-auto space-y-6">
      <section className="space-y-1">
        <p className="font-label-mono text-label-mono text-on-surface-variant uppercase">{isManager ? "All cases" : "My cases"}</p>
        <h2 className="font-display-lg text-[40px] leading-none text-on-surface font-bold tracking-tight">Cases</h2>
        <p className="text-body-md text-on-surface-variant">{cases.length} {status === "all" ? "total" : status} case{cases.length === 1 ? "" : "s"}</p>
      </section>

      {/* Status filter tabs */}
      <section className="flex flex-wrap gap-2 border-b border-outline-variant pb-3">
        {FILTERS.map((f) => {
          const active = f.key === status;
          return (
            <Link
              key={f.key}
              href={`/cases?status=${f.key}`}
              className={`px-4 py-2 rounded-lg font-bold text-[13px] transition-colors ${
                active ? "bg-primary text-on-primary" : "bg-surface-container-high text-on-surface-variant hover:text-on-surface hover:bg-surface-container-highest"
              }`}
            >
              {f.label}
            </Link>
          );
        })}
      </section>

      {tag && (
        <section>
          <Link href={`/cases?status=${status}`} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-bold bg-secondary/15 text-secondary border border-secondary/25 hover:bg-secondary/25 transition-colors">
            <span className="material-symbols-outlined text-[14px]">sell</span>
            {tag}
            <span className="material-symbols-outlined text-[14px]">close</span>
          </Link>
        </section>
      )}

      <section className="space-y-2">
        {cases.map((c) => {
          const dl = deadlineLabel(c.response_deadline);
          const meta = STATUS_META[c.status];
          // The deadline countdown ("Overdue" / "due in…") only makes sense while a
          // case still needs a response. Submitted cases are answered — awaiting the bank.
          const pending = c.status === "needs_response" || c.status === "in_progress";
          return (
            <div
              key={c.id}
              className="glass-card inner-stroke rounded-xl p-4 flex items-center justify-between gap-3 hover:border-outline transition-colors"
            >
              <Link href={`/disputes/${c.id}`} className="min-w-0 flex-1 flex items-center justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-label-mono text-on-background truncate">{c.order_number ?? c.order_id ?? c.id.slice(0, 10)}</span>
                    <span className="font-label-mono text-[10px] uppercase bg-surface-container-highest text-on-surface-variant px-2 py-0.5 rounded">
                      {meta?.label ?? c.status}
                    </span>
                    {c.store && <span className="text-[11px] text-on-surface-variant">{c.store}</span>}
                  </div>
                  <p className="text-body-md text-on-surface-variant truncate mt-0.5">
                    {c.customer_name || c.customer_email || "—"} · {c.reason_code || "—"}
                  </p>
                  {c.tags && c.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {c.tags.map((t) => (
                        <span key={t} className="font-label-mono text-[10px] px-2 py-0.5 rounded-full bg-secondary/10 text-secondary border border-secondary/20">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <p className="font-bold text-on-surface">${money(c.claim_amount)}</p>
                  {pending ? (
                    <p className={`font-label-mono text-[11px] ${textClass[dl.tone]}`}>{dl.text}</p>
                  ) : c.status === "submitted" ? (
                    <p className="font-label-mono text-[11px] text-on-surface-variant">Awaiting bank</p>
                  ) : null}
                </div>
              </Link>
              {isManager && (
                <AssignCase disputeId={c.id} currentAgentId={c.assigned_agent_id} agents={agentOpts} compact />
              )}
              <Link href={`/disputes/${c.id}`} aria-label="Open case" className="shrink-0 text-on-surface-variant hover:text-on-surface">
                <span className="material-symbols-outlined">chevron_right</span>
              </Link>
            </div>
          );
        })}

        {cases.length === 0 && (
          <div className="glass-card inner-stroke rounded-xl p-10 text-center space-y-2">
            <span className="material-symbols-outlined text-on-surface-variant text-[32px]">inbox</span>
            <p className="text-body-lg text-on-surface">No {status === "all" ? "" : status} cases</p>
          </div>
        )}
      </section>
    </div>
  );
}

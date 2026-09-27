import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ISSUE_LABEL, STATUS_LABEL } from "@/lib/resolution";

export const dynamic = "force-dynamic";

type RC = {
  id: string;
  reso_id: string;
  store: string | null;
  status: string;
  issue: string | null;
  customer_username: string | null;
  customer_email: string | null;
  due_date: string | null;
  priority: string;
  assigned_agent_id: string | null;
  mae_draft: string | null;
  manual_outcome: string | null;
  raw: { payment?: { total?: number; currency?: string } } | null;
};

const OUTCOME_LABEL: Record<string, string> = {
  refunded: "Refunded", partial_refund: "Partial refund", replacement: "Replacement",
  reshipped: "Reshipped", denied: "Denied", resolved: "Resolved", escalated: "Escalated",
};

function dueLabel(due: string | null): { text: string; tone: string } {
  if (!due) return { text: "No due date", tone: "text-on-surface-variant" };
  const d = new Date(due);
  const days = Math.ceil((d.getTime() - Date.now()) / 86400000);
  if (days < 0) return { text: `Overdue ${-days}d`, tone: "text-error" };
  if (days === 0) return { text: "Due today", tone: "text-error" };
  if (days <= 2) return { text: `Due in ${days}d`, tone: "text-[#f5a623]" };
  return { text: `Due in ${days}d`, tone: "text-on-surface-variant" };
}

export default async function ResolutionCenter() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("id, display_name, department").eq("user_id", user.id).maybeSingle();
  const isManager = profile?.department?.toLowerCase() === "management";

  // Managers see every actionable case; agents see actionable + anything assigned to them.
  let query = supabase.from("resolution_cases")
    .select("id, reso_id, store, status, issue, customer_username, customer_email, due_date, priority, assigned_agent_id, mae_draft, manual_outcome, raw")
    .order("due_date", { ascending: true, nullsFirst: false });
  if (!isManager && profile?.id) {
    query = query.or(`status.eq.merchant_response_needed,assigned_agent_id.eq.${profile.id}`);
  }
  const { data } = await query;
  const all = (data ?? []) as RC[];
  const active = all.filter((c) => c.status === "merchant_response_needed" && !c.manual_outcome);
  const rest = all.filter((c) => c.status !== "merchant_response_needed" || c.manual_outcome).slice(0, 40);

  const card = (c: RC) => {
    const st = STATUS_LABEL[c.status] ?? { label: c.status, tone: "neutral" as const };
    const dl = dueLabel(c.due_date);
    const amt = c.raw?.payment?.total;
    const cur = (c.raw?.payment?.currency ?? "").toUpperCase();
    const toneCls = st.tone === "warn" ? "text-[#f5a623]" : st.tone === "ok" ? "text-primary" : st.tone === "bad" ? "text-error" : "text-on-surface-variant";
    return (
      <Link key={c.id} href={`/resolution/${c.id}`}
        className="glass-card inner-stroke rounded-xl p-4 flex items-center justify-between gap-4 hover:border-outline transition-colors active:scale-[0.995]">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-label-mono text-on-background truncate">{ISSUE_LABEL[c.issue ?? ""] ?? c.issue ?? "—"}</span>
            <span className={`font-label-mono text-[10px] uppercase px-2 py-0.5 rounded bg-surface-container-highest ${toneCls}`}>{st.label}</span>
            {c.manual_outcome && <span className="font-label-mono text-[10px] uppercase px-2 py-0.5 rounded bg-primary/15 text-primary">{OUTCOME_LABEL[c.manual_outcome] ?? c.manual_outcome}</span>}
            {c.mae_draft && <span className="material-symbols-outlined text-primary text-[16px]" title="Mae draft ready">draft</span>}
          </div>
          <p className="text-body-md text-on-surface-variant truncate mt-0.5">
            {c.store ?? "—"} · {c.customer_email || c.customer_username || "—"}
          </p>
        </div>
        <div className="flex items-center gap-6 shrink-0">
          <div className="text-right">
            <p className="font-bold text-on-surface">{amt != null ? `${amt} ${cur}` : "—"}</p>
            <p className={`font-label-mono text-[11px] ${dl.tone}`}>{dl.text}</p>
          </div>
          <span className="material-symbols-outlined text-on-surface-variant">chevron_right</span>
        </div>
      </Link>
    );
  };

  return (
    <div className="max-w-[1100px] mx-auto space-y-6">
      <section className="space-y-1">
        <p className="font-label-mono text-label-mono text-on-surface-variant uppercase">Whop Resolution Center</p>
        <h2 className="font-display-lg text-[40px] leading-none text-on-surface font-bold tracking-tight">Resolution Center</h2>
        <p className="text-body-md text-on-surface-variant">{active.length} need a response · {all.length} total</p>
      </section>

      {active.length > 0 && (
        <section className="space-y-2">
          <h3 className="font-label-mono text-label-mono text-[#f5a623] uppercase">Needs response</h3>
          {active.map(card)}
        </section>
      )}

      {rest.length > 0 && (
        <section className="space-y-2">
          <h3 className="font-label-mono text-label-mono text-on-surface-variant uppercase">Recently resolved</h3>
          {rest.map(card)}
        </section>
      )}

      {all.length === 0 && (
        <div className="glass-card inner-stroke rounded-xl p-10 text-center space-y-2">
          <span className="material-symbols-outlined text-on-surface-variant text-[32px]">support_agent</span>
          <p className="text-body-lg text-on-surface">No resolution cases</p>
          <p className="text-body-md text-on-surface-variant">New Whop Resolution Center cases will appear here.</p>
        </div>
      )}
    </div>
  );
}

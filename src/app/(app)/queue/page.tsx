import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { deadlineLabel, money, textClass, STATUS_META } from "@/lib/format";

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
};

// Pull the caller's nearest-deadline actionable case (assigns + starts the clock).
async function pullNext() {
  "use server";
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_next_case");
  const row = Array.isArray(data) ? data[0] : data;
  if (row?.id) redirect(`/disputes/${row.id}`);
  revalidatePath("/queue");
}

export default async function MyQueue() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, display_name")
    .eq("user_id", user.id)
    .maybeSingle();

  let cases: Case[] = [];
  if (profile?.id) {
    const { data } = await supabase
      .from("disputes")
      .select("id, order_id, order_number, customer_name, customer_email, claim_amount, reason_code, response_deadline, status")
      .eq("assigned_agent_id", profile.id)
      .in("status", ["needs_response", "in_progress"])
      .order("response_deadline", { ascending: true, nullsFirst: false });
    cases = (data ?? []) as Case[];
  }

  return (
    <div className="max-w-[1100px] mx-auto space-y-6">
      <section className="flex items-end justify-between flex-wrap gap-3">
        <div className="space-y-1">
          <p className="font-label-mono text-label-mono text-on-surface-variant uppercase">
            {profile?.display_name ? `${profile.display_name}'s work` : "My work"}
          </p>
          <h2 className="font-display-lg text-[40px] leading-none text-on-surface font-bold tracking-tight">My Queue</h2>
          <p className="text-body-md text-on-surface-variant">{cases.length} active case{cases.length === 1 ? "" : "s"}</p>
        </div>
        <form action={pullNext}>
          <button
            type="submit"
            className="bg-primary hover:bg-primary-container text-on-primary px-5 py-3 rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95 shadow-[0_0_20px_rgba(78,222,163,0.2)]"
          >
            <span className="material-symbols-outlined">bolt</span>
            Get Next
          </button>
        </form>
      </section>

      <section className="space-y-2">
        {cases.map((c) => {
          const dl = deadlineLabel(c.response_deadline);
          const meta = STATUS_META[c.status];
          return (
            <Link
              key={c.id}
              href={`/disputes/${c.id}`}
              className="glass-card inner-stroke rounded-xl p-4 flex items-center justify-between gap-4 hover:border-outline transition-colors active:scale-[0.995]"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-label-mono text-on-background truncate">{c.order_number ?? c.order_id ?? c.id.slice(0, 10)}</span>
                  <span className="font-label-mono text-[10px] uppercase bg-surface-container-highest text-on-surface-variant px-2 py-0.5 rounded">
                    {meta?.label ?? c.status}
                  </span>
                </div>
                <p className="text-body-md text-on-surface-variant truncate mt-0.5">
                  {c.customer_name || c.customer_email || "—"} · {c.reason_code || "—"}
                </p>
              </div>
              <div className="flex items-center gap-6 shrink-0">
                <div className="text-right">
                  <p className="font-bold text-on-surface">${money(c.claim_amount)}</p>
                  <p className={`font-label-mono text-[11px] ${textClass[dl.tone]}`}>{dl.text}</p>
                </div>
                <span className="material-symbols-outlined text-on-surface-variant">chevron_right</span>
              </div>
            </Link>
          );
        })}

        {cases.length === 0 && (
          <div className="glass-card inner-stroke rounded-xl p-10 text-center space-y-2">
            <span className="material-symbols-outlined text-on-surface-variant text-[32px]">inbox</span>
            <p className="text-body-lg text-on-surface">No cases in your queue</p>
            <p className="text-body-md text-on-surface-variant">
              Hit <span className="text-primary font-medium">Get Next</span> to receive the next case auto-assigned to you (nearest deadline, no skipping).
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

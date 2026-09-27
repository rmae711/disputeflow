import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ResolutionMae from "@/components/ResolutionMae";
import ResolutionOutcome from "@/components/ResolutionOutcome";
import { ISSUE_LABEL, STATUS_LABEL } from "@/lib/resolution";

export const dynamic = "force-dynamic";

type RC = {
  id: string;
  reso_id: string;
  company_id: string | null;
  store: string | null;
  status: string;
  issue: string | null;
  customer_username: string | null;
  customer_email: string | null;
  due_date: string | null;
  merchant_response_actions: string[] | null;
  matched_dispute_id: string | null;
  mae_draft: string | null;
  customer_message: string | null;
  manual_outcome: string | null;
  manual_outcome_note: string | null;
  raw: { payment?: { total?: number; currency?: string; paid_at?: string } } | null;
};

const ACTION_LABEL: Record<string, string> = {
  accept: "Accept (refund the customer)",
  deny: "Deny (reject the claim)",
  request_more_info: "Request more info",
};

export default async function ResolutionDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: rc } = await supabase.from("resolution_cases").select("*").eq("id", id).maybeSingle<RC>();
  if (!rc) notFound();

  const st = STATUS_LABEL[rc.status] ?? { label: rc.status, tone: "neutral" as const };
  const amt = rc.raw?.payment?.total;
  const cur = (rc.raw?.payment?.currency ?? "").toUpperCase();
  const whopUrl = rc.company_id ? `https://whop.com/dashboard/${rc.company_id}/resolution-center/${rc.reso_id}` : null;

  return (
    <div className="w-full max-w-3xl mx-auto flex flex-col min-h-full">
      <header className="sticky top-0 z-50 flex justify-between items-center px-4 h-16 bg-background border-b border-outline-variant">
        <div className="flex items-center gap-4">
          <Link href="/resolution" className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-surface-variant transition-transform active:scale-95">
            <span className="material-symbols-outlined text-primary">arrow_back</span>
          </Link>
          <h1 className="font-headline-md text-body-lg font-bold text-primary">Resolution Case</h1>
        </div>
        {whopUrl && (
          <a href={whopUrl} target="_blank" rel="noopener noreferrer"
            className="text-[13px] font-bold text-primary flex items-center gap-1 hover:underline">
            Open in Whop <span className="material-symbols-outlined text-[16px]">open_in_new</span>
          </a>
        )}
      </header>

      <main className="flex-1 px-4 py-6 space-y-8">
        <section className="space-y-2">
          <div className="flex items-baseline gap-2">
            <span className="font-display-lg text-[32px] text-on-background font-bold">{amt != null ? amt : "—"}</span>
            <span className="font-label-mono text-on-surface-variant">{cur}</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container border border-outline-variant font-label-mono uppercase tracking-wider text-on-surface-variant">
              {ISSUE_LABEL[rc.issue ?? ""] ?? rc.issue ?? "—"}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container border border-outline-variant font-label-mono uppercase tracking-wider text-on-surface-variant">
              {st.label}
            </span>
          </div>
          <p className="text-body-md text-on-surface-variant">
            {rc.store ?? "—"} · {rc.customer_email || rc.customer_username || "—"}
            {rc.due_date ? ` · due ${new Date(rc.due_date).toLocaleDateString()}` : ""}
          </p>
        </section>

        {/* Mae outreach — generate + edit + copy, Mc-Queen sends it */}
        <ResolutionMae caseId={rc.id} initialDraft={rc.mae_draft} initialCustomerMessage={rc.customer_message} />

        {/* Manual outcome tagging — closes the case out on the agent platform */}
        <ResolutionOutcome caseId={rc.id} initialOutcome={rc.manual_outcome} initialNote={rc.manual_outcome_note} />

        {/* Merchant decision — done in Whop (SDK doesn't expose these actions) */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">gavel</span>
            <h2 className="font-headline-md text-body-lg font-bold">Decision</h2>
          </div>
          <div className="glass-card inner-stroke rounded-xl p-5 space-y-3">
            <p className="text-body-md text-on-surface-variant">
              After reaching out, record the decision in Whop&apos;s Resolution Center. Available responses for this case:
            </p>
            <div className="flex flex-wrap gap-2">
              {(rc.merchant_response_actions ?? []).length > 0 ? (
                (rc.merchant_response_actions ?? []).map((a) => (
                  <span key={a} className="px-3 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant text-body-md text-on-surface">
                    {ACTION_LABEL[a] ?? a}
                  </span>
                ))
              ) : (
                <span className="text-body-md text-on-surface-variant">No merchant actions available (case resolved).</span>
              )}
            </div>
            {whopUrl && (
              <a href={whopUrl} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-primary hover:bg-primary-container text-on-primary px-5 py-3 rounded-xl font-bold transition-all active:scale-95 w-fit">
                <span className="material-symbols-outlined text-[18px]">open_in_new</span>
                Respond in Whop
              </a>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

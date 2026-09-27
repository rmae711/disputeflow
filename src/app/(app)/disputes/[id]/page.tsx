import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { deadlineLabel, money, textClass, STATUS_META } from "@/lib/format";
import RebuttalPanel from "@/components/RebuttalPanel";
import LinkedOrderPanel, { type LinkedOrder } from "@/components/LinkedOrderPanel";
import WhopAnswerForm, { type WhopAnswer } from "@/components/WhopAnswerForm";
import SubmitToWhop from "@/components/SubmitToWhop";
import ManualLinkOrder from "@/components/ManualLinkOrder";
import AttachLink from "@/components/AttachLink";
import GenerateEvidence from "@/components/GenerateEvidence";
import EvidenceDocuments from "@/components/EvidenceDocuments";
import ZendeskConversation from "@/components/ZendeskConversation";
import CsSopAudit from "@/components/CsSopAudit";
import AssignCase, { type AgentOpt } from "@/components/AssignCase";
import TagEditor from "@/components/TagEditor";
import CasePlaybook from "@/components/CasePlaybook";
import RefundButton from "@/components/RefundButton";
import ProcessRefund from "@/components/ProcessRefund";
import SupplierFollowup from "@/components/SupplierFollowup";
import AnsweredInWhop from "@/components/AnsweredInWhop";
import AgentAnalysis from "@/components/AgentAnalysis";
import AuditEvidence from "@/components/AuditEvidence";

export const dynamic = "force-dynamic";

type Dispute = {
  id: string;
  order_id: string | null;
  order_number: string | null;
  title: string | null;
  status: string;
  reason_code: string | null;
  claim_amount: number | null;
  customer_name: string | null;
  customer_email: string | null;
  response_deadline: string | null;
  created_at: string;
  external_data: Record<string, unknown> | null;
  tags: string[] | null;
  card_brand: string | null;
  assigned_agent_id: string | null;
};

export default async function DisputeDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: dispute } = await supabase
    .from("disputes")
    .select(
      "id, order_id, order_number, title, status, reason_code, claim_amount, customer_name, customer_email, response_deadline, created_at, external_data, tags, card_brand, assigned_agent_id",
    )
    .eq("id", id)
    .maybeSingle<Dispute>();

  if (!dispute) notFound();

  // Managers can (re)assign this case to an agent.
  const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
  const isManager = (roles ?? []).some((r) => ["owner", "coo", "manager", "cs_manager"].includes(r.role as string));
  let agentOpts: AgentOpt[] = [];
  if (isManager) {
    const { data: aRoles } = await supabase.from("user_roles").select("user_id").eq("role", "agent");
    const uids = (aRoles ?? []).map((r) => r.user_id);
    const { data: profs } = await supabase.from("profiles").select("id, display_name, available")
      .in("user_id", uids.length ? uids : ["00000000-0000-0000-0000-000000000000"]);
    agentOpts = ((profs ?? []) as AgentOpt[]).sort((a, b) => (a.display_name || "").localeCompare(b.display_name || ""));
  }

  const { data: draft } = await supabase
    .from("rebuttal_drafts")
    .select("id, paste_text, win_probability")
    .eq("dispute_id", dispute.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const dl = deadlineLabel(dispute.response_deadline);
  const ext = dispute.external_data ?? {};
  const statusMeta = STATUS_META[dispute.status];
  const linkedOrder = (ext.linked_order as LinkedOrder | undefined) ?? null;

  // Whop fields live at external_data top level (imported disputes) or under
  // external_data.whop_event.data (captured disputes). Everything below is
  // real content Whop generated — pre-filled so agents copy instead of retype.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = (((ext as any).whop_event?.data ?? ext) as Record<string, any>) ?? {};
  // Deep link to the actual dispute in the Whop dashboard (mirrors the resolution-center link).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const eAny = ext as any;
  const whopCompany: string | null = eAny?._whop?.company_id ?? eAny?.company?.id ?? eAny?.company_id ?? w?.company?.id ?? null;
  const whopDisputeId: string | null =
    eAny?._whop?.whop_dispute_id ??
    (typeof eAny?.id === "string" && eAny.id.startsWith("dspt_") ? eAny.id : null) ??
    (typeof dispute.order_id === "string" && dispute.order_id.startsWith("dspt_") ? dispute.order_id : null);
  const whopUrl = whopCompany
    ? `https://whop.com/dashboard/${whopCompany}/disputes${whopDisputeId ? `/${whopDisputeId}` : ""}`
    : null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const att = (v: any, label: string) => ({ label, filename: v?.filename ?? null, url: v?.url ?? null });
  const answer: WhopAnswer = {
    reason: w.reason ?? null,
    reason_code: w.reason_code ?? dispute.reason_code ?? null,
    email: dispute.customer_email ?? w.customer_email_address ?? null,
    customer_name: dispute.customer_name ?? w.customer_name ?? null,
    billing_address: w.billing_address ?? null,
    purchase_date: w.service_date ?? w.payment?.paid_at ?? (typeof ext.disputed_date === "string" ? ext.disputed_date : null),
    description: w.product_description ?? null,
    access_activity_log: w.access_activity_log ?? null,
    cancellation_policy_disclosure: w.cancellation_policy_disclosure ?? null,
    cancellation_policy_pdf: w.cancellation_policy_attachment?.url ?? null,
    refund_refusal_explanation: w.refund_refusal_explanation ?? null,
    refund_policy_disclosure: w.refund_policy_disclosure ?? null,
    refund_policy_pdf: w.refund_policy_attachment?.url ?? null,
    additional_information: w.notes ?? null,
    attachments: [
      att(w.customer_communication_attachment, "Customer communications"),
      att(w.uncategorized_attachment, "Supporting evidence"),
    ].filter((x) => x.url),
  };

  // Apply any agent edits (external_data.evidence_overrides) over the captured
  // content so the form loads what was last saved.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ov = ((ext as any).evidence_overrides as Record<string, any>) ?? {};
  const ovv = (k: string, fallback: string | null) =>
    typeof ov[k] === "string" && ov[k] !== "" ? (ov[k] as string) : fallback;
  answer.email = ovv("customer_email_address", answer.email);
  answer.customer_name = ovv("customer_name", answer.customer_name);
  answer.billing_address = ovv("billing_address", answer.billing_address);
  answer.purchase_date = ovv("service_date", answer.purchase_date);
  answer.description = ovv("product_description", answer.description);
  answer.access_activity_log = ovv("access_activity_log", answer.access_activity_log);
  answer.cancellation_policy_disclosure = ovv("cancellation_policy_disclosure", answer.cancellation_policy_disclosure);
  answer.refund_refusal_explanation = ovv("refund_refusal_explanation", answer.refund_refusal_explanation);
  answer.refund_policy_disclosure = ovv("refund_policy_disclosure", answer.refund_policy_disclosure);
  answer.additional_information = ovv("notes", answer.additional_information);

  // Evidence attachment slots: an agent-uploaded file (evidence_overrides[slot]) wins,
  // otherwise fall back to whatever Whop already had on the dispute.
  const docSlots = ["uncategorized_attachment", "customer_communication_attachment", "refund_policy_attachment", "cancellation_policy_attachment"];
  const initialDocs: Record<string, { id?: string; filename?: string; url?: string | null } | null> = {};
  for (const s of docSlots) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const uploaded = (ov as Record<string, any>)[s];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const whopAtt = (w as Record<string, any>)[s];
    // Only trust a Whop-original attachment if it's a REAL file (id starts with
    // file_) and not Whop's generic boilerplate legal.pdf — otherwise the file
    // buttons 404/500 on a phantom document.
    const validWhopAtt =
      whopAtt?.id &&
      String(whopAtt.id).startsWith("file_") &&
      !String(whopAtt.url ?? "").includes("/core/legal.pdf");
    initialDocs[s] = uploaded?.id
      ? { id: uploaded.id, filename: uploaded.filename, url: uploaded.url }
      : (validWhopAtt ? { id: whopAtt.id, filename: whopAtt.filename ?? "attachment", url: whopAtt.url ?? null } : null);
  }

  return (
    <div className="w-full max-w-[1400px] mx-auto flex flex-col min-h-full">
      {/* Top AppBar */}
      <header className="sticky top-0 z-50 flex justify-between items-center px-4 h-16 bg-background border-b border-outline-variant">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="w-10 h-10 flex items-center justify-center rounded-full active:scale-95 transition-transform hover:bg-surface-variant"
          >
            <span className="material-symbols-outlined text-primary">arrow_back</span>
          </Link>
          <h1 className="font-headline-md text-body-lg font-bold text-primary">Dispute Evidence</h1>
        </div>
        {whopUrl && (
          <a
            href={whopUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open this dispute in the Whop dashboard"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary/10 text-primary border border-primary/25 font-bold text-[13px] hover:bg-primary/20 transition-all active:scale-95"
          >
            <span className="material-symbols-outlined text-[18px]">open_in_new</span>
            <span className="hidden sm:inline">Open in Whop</span>
          </a>
        )}
      </header>

      <main className="flex-1 px-4 md:px-8 py-6 space-y-6">
        {/* Header Info — full width */}
        <section className="space-y-2">
          <div className="flex items-baseline gap-2">
            <span className="font-display-lg text-[32px] text-on-background font-bold">${money(dispute.claim_amount)}</span>
            <span className="font-label-mono text-on-surface-variant">USD</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Deadline countdown only applies while the case still needs a response. */}
            {(dispute.status === "needs_response" || dispute.status === "in_progress") ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-container/10 border border-primary-container/20">
                <span className="material-symbols-outlined fill text-[14px] text-primary">info</span>
                <span className={`font-label-mono uppercase tracking-wider ${textClass[dl.tone]}`}>{dl.text}</span>
              </div>
            ) : dispute.status === "submitted" ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container border border-outline-variant">
                <span className="font-label-mono text-on-surface-variant uppercase tracking-wider">Awaiting bank</span>
              </div>
            ) : null}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container border border-outline-variant">
              <span className="font-label-mono text-on-surface-variant uppercase tracking-wider">
                {statusMeta?.label ?? dispute.status}
              </span>
            </div>
          </div>
        </section>

        {/* Two-column workspace: build the response (left) · read the context (right).
            Collapses to a single column below xl. */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT — build the response */}
          <div className="xl:col-span-7 space-y-6">
            {/* Disputed banner — mirrors Whop's header */}
            <section className="rounded-xl border border-outline-variant bg-surface-container/40 p-4 space-y-1">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-error text-[18px]">warning</span>
                <span className="font-bold text-on-surface">This payment was disputed</span>
              </div>
              <p className="text-body-md text-on-surface-variant">
                Dispute reason: <span className="text-on-surface font-semibold">{answer.reason || dispute.reason_code || "—"}</span>
              </p>
              {answer.reason_code && (
                <p className="text-body-md text-on-surface-variant">
                  Reason code: <span className="text-on-surface">{answer.reason_code}</span>
                </p>
              )}
            </section>

            {/* Per-case FAQ / playbook: network + reason → how to remedy it */}
            <CasePlaybook cardBrand={dispute.card_brand} reasonCode={dispute.reason_code} />

            {/* Agent's own analysis — primary reference for the AI rebuttal */}
            <AgentAnalysis
              disputeId={dispute.id}
              initial={((ext as Record<string, unknown>).agent_analysis as { text?: string } | undefined)?.text ?? null}
            />

            {/* One-click AI draft of the six rebuttal sections, tailored to the reason code */}
            <GenerateEvidence
              disputeId={dispute.id}
              reasonCode={dispute.reason_code}
              alreadyGenerated={Boolean((ext as Record<string, unknown>).evidence_generated_at)}
            />

            {/* Whop dispute-response form — pre-filled from the captured payload, copy-ready */}
            <WhopAnswerForm a={answer} disputeId={dispute.id} />

            {/* Evidence documents — upload files that attach on stage/submit */}
            <EvidenceDocuments disputeId={dispute.id} initial={initialDocs} />

            {/* AI audit of the attached docs before submitting */}
            <AuditEvidence disputeId={dispute.id} />

            {/* Stage / submit the evidence straight to Whop */}
            <SubmitToWhop disputeId={dispute.id} status={dispute.status} isManager={isManager} />

            {/* Fallback: agent handled it directly in Whop — still counts for productivity */}
            <div className="glass-card inner-stroke rounded-xl p-5 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1">
                <p className="text-body-md font-semibold text-on-surface">Handled this in the Whop dashboard?</p>
                <p className="text-[12px] text-on-surface-variant">Mark it answered so it counts toward your stats without submitting evidence from here.</p>
              </div>
              <AnsweredInWhop disputeId={dispute.id} status={dispute.status} />
            </div>

            {/* Record-only refund — mark the case refunded instead of fighting it */}
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">paid</span>
                <h2 className="font-headline-md text-body-lg font-bold">Refund</h2>
              </div>
              <div className="glass-card inner-stroke rounded-xl p-5 flex flex-wrap items-center gap-3">
                <ProcessRefund
                  disputeId={dispute.id}
                  status={dispute.status}
                  claimAmount={dispute.claim_amount}
                  payment={{
                    total: typeof w.payment?.total === "number" ? w.payment.total : null,
                    currency: typeof w.payment?.currency === "string" ? w.payment.currency : null,
                    last4: (w.payment?.card_last4 ?? null) as string | null,
                    brand: (w.payment?.card_brand ?? null) as string | null,
                    hasId: typeof w.payment?.id === "string" && w.payment.id.startsWith("pay_"),
                  }}
                />
                <RefundButton disputeId={dispute.id} status={dispute.status} claimAmount={dispute.claim_amount} />
                <SupplierFollowup disputeId={dispute.id} kind="cancel" variant="button" orderName={dispute.order_number} />
              </div>
              <p className="text-[12px] text-on-surface-variant -mt-2">
                <span className="text-error font-semibold">Process refund</span> issues the money back through Whop (irreversible).
                <span className="text-on-surface"> Record refund</span> only logs a refund you did elsewhere.
              </p>
            </section>

            {/* Rebuttal editor → Submit (submit_case RPC) */}
            <RebuttalPanel
              disputeId={dispute.id}
              status={dispute.status}
              initialText={draft?.paste_text ?? ""}
              initialWin={draft?.win_probability ?? null}
              initialDraftId={draft?.id ?? null}
            />
          </div>

          {/* RIGHT — read the context */}
          <div className="xl:col-span-5 space-y-6">
            {/* Manager: assign this case to an agent */}
            {isManager && (
              <div className="glass-card inner-stroke rounded-xl p-5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary">assignment_ind</span>
                  <span className="font-headline-md text-body-md font-bold">Assigned agent</span>
                </div>
                <AssignCase disputeId={dispute.id} currentAgentId={dispute.assigned_agent_id} agents={agentOpts} compact />
              </div>
            )}

            {/* Manual case tags */}
            <TagEditor disputeId={dispute.id} initialTags={dispute.tags ?? []} />

            {/* Customer + linked Shopify order + tracking — everything in one place. */}
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">person</span>
                <h2 className="font-headline-md text-body-lg font-bold">Customer &amp; order</h2>
              </div>
              {linkedOrder?.matched ? (
                <div className="space-y-4">
                  <LinkedOrderPanel data={linkedOrder} reasonCode={dispute.reason_code} disputeId={dispute.id} />
                  {!linkedOrder.tracking?.number && <AttachLink disputeId={dispute.id} />}
                </div>
              ) : (
                <div className="space-y-4">
                  {(dispute.customer_name || dispute.customer_email || answer.billing_address) && (
                    <div className="glass-card inner-stroke rounded-xl p-5 space-y-1.5">
                      <p className="text-[11px] uppercase tracking-wider text-on-surface-variant">Customer</p>
                      {dispute.customer_name && <p className="text-on-surface font-semibold">{dispute.customer_name}</p>}
                      {dispute.customer_email && <p className="text-body-md text-on-surface-variant">{dispute.customer_email}</p>}
                      {answer.billing_address && <p className="text-body-md text-on-surface-variant">{answer.billing_address}</p>}
                      <p className="text-[12px] text-on-surface-variant/70 pt-1">No Shopify order matched yet — paste a link below to pull items &amp; tracking.</p>
                    </div>
                  )}
                  <AttachLink disputeId={dispute.id} />
                  <ManualLinkOrder disputeId={dispute.id} />
                </div>
              )}
            </section>

            {/* Customer's Zendesk conversation — auto-loaded by email, attachable as evidence */}
            {dispute.customer_email && <ZendeskConversation disputeId={dispute.id} />}

            {/* Audit the CS team's handling of this customer against the CS SOP */}
            {dispute.customer_email && (
              <CsSopAudit
                disputeId={dispute.id}
                initialAudit={(ext as Record<string, unknown>).cs_sop_audit as React.ComponentProps<typeof CsSopAudit>["initialAudit"]}
                authors={[]}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Analysis = { overall_score?: number; self_defeating?: boolean; top_issues?: string[]; fix?: string };

// Human labels for the attachment slots we may omit.
const SLOT_LABEL: Record<string, string> = {
  customer_communication_attachment: "the customer conversation",
  uncategorized_attachment: "an extra attachment",
};
const omitLabel = (omit: string[]) =>
  omit.map((s) => SLOT_LABEL[s] ?? s).join(" and ");

// Stage evidence to Whop (safe/idempotent) or submit it to the bank (final). The final
// submit runs an AI evidence audit FIRST. If the evidence is self-defeating, the gate
// blocks — EXCEPT when the only problem is a self-defeating customer conversation and a
// real winner (carrier POD / disclosed terms) survives without it: then anyone can
// omit the conversation and submit on the rest in one click. A manager can still
// override a genuine block.
export default function SubmitToWhop({ disputeId, status, isManager = false }: { disputeId: string; status: string; isManager?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<null | "stage" | "submit">(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [auditing, setAuditing] = useState(false);
  const [gate, setGate] = useState<{ analysis: Analysis | null; noDocs: boolean; autoOmit: boolean; omit: string[] } | null>(null);
  const [overridden, setOverridden] = useState(false);
  const submitted = status === "submitted";

  async function readErr(data: unknown, error: unknown): Promise<string> {
    let real = (data as { error?: string })?.error;
    const ctx = (error as { context?: { json?: () => Promise<{ error?: string }> } })?.context;
    if (!real && ctx?.json) { try { real = (await ctx.json())?.error; } catch { /* */ } }
    return real || (error as { message?: string })?.message || "Something went wrong.";
  }

  async function call(action: "stage" | "submit", omit: string[] = []) {
    setBusy(action); setMsg(null);
    const supabase = createClient();
    const { data, error } = await supabase.functions.invoke("whop-dispute-evidence", {
      body: { dispute_id: disputeId, action, ...(omit.length ? { omit } : {}), ...(action === "submit" ? { confirm: true } : {}) },
    });
    setBusy(null); setConfirmOpen(false); setGate(null); setOverridden(false);
    if (error || data?.ok === false) { setMsg({ tone: "err", text: await readErr(data, error) }); return; }
    if (action === "stage") setMsg({ tone: "ok", text: `Staged to Whop (${data?.fields?.length ?? 0} fields). Review on Whop, then submit.` });
    else {
      const dropped = (data?.omitted ?? []) as string[];
      setMsg({ tone: "ok", text: dropped.length ? `Submitted to the bank on delivery + terms; left off ${omitLabel(dropped)}. This dispute is now final.` : "Submitted to the bank. This dispute is now final." });
      router.refresh();
    }
  }

  // Runs the audit gate, then submits if clean or overridden.
  async function attemptSubmit() {
    if (!overridden) {
      setAuditing(true); setMsg(null);
      const { data } = await createClient().functions.invoke("evidence-audit", { body: { dispute_id: disputeId } });
      setAuditing(false);
      const an = (data?.analysis ?? null) as Analysis | null;
      const flagged = Boolean(data?.no_docs) || (an != null && (an.self_defeating === true || (an.overall_score ?? 5) <= 2));
      if (flagged) {
        setGate({
          analysis: an,
          noDocs: Boolean(data?.no_docs),
          autoOmit: Boolean(data?.auto_omittable),
          omit: (data?.recommended_omit ?? []) as string[],
        });
        return;
      }
    }
    await call("submit");
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-primary">send</span>
        <h2 className="font-headline-md text-body-lg font-bold">Submit to Whop</h2>
      </div>

      <div className="glass-card inner-stroke rounded-xl p-5 space-y-4">
        {submitted ? (
          <div className="flex items-center gap-2 text-primary">
            <span className="material-symbols-outlined">check_circle</span>
            <span className="text-body-md font-semibold">Evidence submitted — final, cannot be modified.</span>
          </div>
        ) : (
          <>
            <p className="text-body-md text-on-surface-variant">
              Pushes the fields above to Whop. <span className="text-on-surface">Stage</span> is safe and repeatable;
              <span className="text-on-surface"> Submit</span> runs an evidence check, then sends it to the bank and can&apos;t be undone.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => call("stage")} disabled={busy !== null}
                className="bg-surface-container-high border border-outline-variant text-on-surface px-5 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-surface-container-highest transition-all active:scale-95 disabled:opacity-60">
                <span className="material-symbols-outlined text-[18px]">cloud_upload</span>{busy === "stage" ? "Staging…" : "Stage to Whop"}
              </button>
              <button type="button" onClick={() => { setGate(null); setOverridden(false); setConfirmOpen(true); }} disabled={busy !== null}
                className="bg-primary hover:bg-primary-container text-on-primary px-5 py-3 rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95 shadow-[0_0_20px_rgba(78,222,163,0.2)] disabled:opacity-60">
                <span className="material-symbols-outlined text-[18px]">gavel</span>Submit to bank
              </button>
            </div>
          </>
        )}

        {msg && (
          <div className={`rounded-lg p-3 flex items-start gap-2 border ${msg.tone === "ok" ? "bg-primary/5 border-primary/20" : "bg-error/5 border-error/20"}`}>
            <span className={`material-symbols-outlined text-[18px] ${msg.tone === "ok" ? "text-primary" : "text-error"}`}>{msg.tone === "ok" ? "check_circle" : "error"}</span>
            <span className={`text-body-md ${msg.tone === "ok" ? "text-primary" : "text-error"}`}>{msg.text}</span>
          </div>
        )}
      </div>

      {confirmOpen && (
        <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4" onClick={() => setConfirmOpen(false)}>
          <div className="glass-card inner-stroke rounded-2xl p-6 max-w-lg w-full space-y-4" onClick={(e) => e.stopPropagation()}>
            {!gate ? (
              <>
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-error">warning</span>
                  <h3 className="text-body-lg font-bold text-on-surface">Submit to the bank?</h3>
                </div>
                <p className="text-body-md text-on-surface-variant">
                  This runs an AI evidence check, then sends the evidence to Whop and the bank.
                  <span className="text-on-surface font-semibold"> It cannot be modified or withdrawn afterward.</span>
                </p>
                <div className="flex justify-end gap-3 pt-1">
                  <button type="button" onClick={() => setConfirmOpen(false)} className="px-5 py-2.5 rounded-xl font-bold text-on-surface-variant hover:text-on-surface">Cancel</button>
                  <button type="button" onClick={attemptSubmit} disabled={busy !== null || auditing}
                    className="bg-primary hover:bg-primary-container text-on-primary px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 active:scale-95 disabled:opacity-60">
                    <span className="material-symbols-outlined text-[18px]">{auditing ? "hourglass_empty" : "gavel"}</span>
                    {auditing ? "Checking evidence…" : busy === "submit" ? "Submitting…" : "Check & submit"}
                  </button>
                </div>
              </>
            ) : gate.autoOmit ? (
              <>
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary">auto_fix_high</span>
                  <h3 className="text-body-lg font-bold text-on-surface">Leave off {omitLabel(gate.omit)}?</h3>
                </div>
                <p className="text-body-md text-on-surface-variant">
                  The AI check found that <span className="text-on-surface font-semibold">{omitLabel(gate.omit)}</span> argues for the
                  customer, so it would hurt us at the bank. Your <span className="text-on-surface font-semibold">delivery proof and
                  disclosed terms stand on their own</span> — we can submit on those and simply not volunteer the conversation.
                </p>
                <div className="rounded-lg bg-primary/[0.06] border border-primary/20 p-3 text-[13px] text-on-surface">
                  We&apos;ll submit <span className="font-bold text-primary">without</span> {omitLabel(gate.omit)}. Nothing is altered — it&apos;s just left off. This is final and can&apos;t be undone.
                </div>
                <div className="flex justify-end gap-3 pt-1">
                  <button type="button" onClick={() => setConfirmOpen(false)} className="px-5 py-2.5 rounded-xl font-bold text-on-surface-variant hover:text-on-surface">Keep reviewing</button>
                  <button type="button" onClick={() => { setGate(null); void call("submit", gate.omit); }} disabled={busy !== null}
                    className="bg-primary hover:bg-primary-container text-on-primary px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 active:scale-95 disabled:opacity-60">
                    <span className="material-symbols-outlined text-[18px]">gavel</span>{busy === "submit" ? "Submitting…" : `Omit & submit`}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-error">block</span>
                  <h3 className="text-body-lg font-bold text-error">Evidence check failed — submit blocked</h3>
                </div>
                {gate.noDocs ? (
                  <p className="text-body-md text-on-surface">No documents are attached. Attach real carrier proof-of-delivery and the order record before submitting.</p>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span className={`text-2xl font-bold ${(gate.analysis?.overall_score ?? 0) >= 3 ? "text-amber-500" : "text-error"}`}>{gate.analysis?.overall_score ?? "—"}<span className="text-body-md text-on-surface-variant">/5</span></span>
                      {gate.analysis?.self_defeating && <span className="font-label-mono text-[10px] uppercase px-2 py-0.5 rounded bg-error/15 text-error border border-error/30">self-defeating</span>}
                    </div>
                    <ul className="space-y-1">
                      {(gate.analysis?.top_issues ?? []).slice(0, 4).map((it, i) => (
                        <li key={i} className="flex items-start gap-2 text-[13px] text-on-surface"><span className="material-symbols-outlined text-error text-[16px] mt-0.5">priority_high</span><span>{it}</span></li>
                      ))}
                    </ul>
                    {gate.analysis?.fix && <div className="rounded-lg bg-primary/[0.06] border border-primary/20 p-3 text-[13px] text-on-surface"><span className="font-bold text-primary">Fix: </span>{gate.analysis.fix}</div>}
                  </div>
                )}
                <div className="flex justify-end gap-3 pt-1">
                  <button type="button" onClick={() => setConfirmOpen(false)} className="px-5 py-2.5 rounded-xl font-bold text-on-surface-variant hover:text-on-surface">Fix it first</button>
                  {isManager && (
                    <button type="button" onClick={() => { setOverridden(true); setGate(null); void call("submit"); }} disabled={busy !== null}
                      className="bg-error/10 text-error border border-error/30 px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 hover:bg-error/20 active:scale-95 disabled:opacity-60">
                      <span className="material-symbols-outlined text-[18px]">gavel</span>{busy === "submit" ? "Submitting…" : "Override & submit anyway"}
                    </button>
                  )}
                </div>
                {!isManager && <p className="text-[12px] text-on-surface-variant">A manager must override to submit evidence that failed the check.</p>}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

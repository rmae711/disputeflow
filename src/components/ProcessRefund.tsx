"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { money } from "@/lib/format";

type Payment = { total: number | null; currency: string | null; last4: string | null; brand: string | null; hasId: boolean };

// Process a REAL refund: issues the money back through Whop (whop-refund edge fn) and
// records it on the case. Distinct from RefundButton, which only records the decision.
// Built for the supplier-acknowledged-loss workflow. Irreversible — hard confirm + reason.
export default function ProcessRefund({
  disputeId,
  status,
  claimAmount,
  payment,
}: {
  disputeId: string;
  status: string;
  claimAmount: number | null;
  payment: Payment;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<"full" | "partial">("full");
  const [amount, setAmount] = useState<string>("");
  const [reason, setReason] = useState("Supplier confirmed the merchandise was lost and authorized a refund.");
  const [supplierConfirmed, setSupplierConfirmed] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  const alreadyRefunded = status === "refunded";
  const cur = (payment.currency ?? "USD").toUpperCase();
  const fullAmt = payment.total ?? claimAmount ?? null;
  const shownAmt = type === "partial" ? (Number(amount) || 0) : (fullAmt ?? 0);

  async function submit() {
    setBusy(true); setMsg(null);
    const { data, error } = await createClient().functions.invoke("whop-refund", {
      body: {
        dispute_id: disputeId,
        mode: type,
        ...(type === "partial" ? { partial_amount: Number(amount) } : {}),
        reason: reason.trim() || null,
        supplier_confirmed: supplierConfirmed,
      },
    });
    setBusy(false);
    // surface the edge fn's real error text
    let realErr = (data as { error?: string })?.error;
    const ctx = (error as { context?: { json?: () => Promise<{ error?: string }> } })?.context;
    if (!realErr && ctx?.json) { try { realErr = (await ctx.json())?.error; } catch { /* */ } }
    if (error || data?.ok === false) { setMsg({ tone: "err", text: realErr || error?.message || "Refund failed." }); return; }
    setMsg({ tone: "ok", text: `Refunded ${money(data?.amount ?? shownAmt)} ${data?.currency ?? cur} through Whop. Recorded on the case.` });
    setTimeout(() => { setOpen(false); router.refresh(); }, 1400);
  }

  if (alreadyRefunded) {
    return (
      <div className="flex items-center gap-2 text-error">
        <span className="material-symbols-outlined">paid</span>
        <span className="text-body-md font-semibold">Refunded.</span>
      </div>
    );
  }

  const partialInvalid = type === "partial" && (!amount || isNaN(Number(amount)) || Number(amount) <= 0);
  const canSubmit = !busy && payment.hasId && reason.trim().length > 0 && !partialInvalid;

  return (
    <>
      <button
        type="button"
        onClick={() => { setOpen(true); setMsg(null); }}
        disabled={!payment.hasId}
        title={payment.hasId ? "Issue a real refund through Whop" : "No Whop payment linked to this case"}
        className="bg-error/10 border border-error/30 text-error px-5 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-error/15 transition-all active:scale-95 disabled:opacity-50"
      >
        <span className="material-symbols-outlined text-[18px]">currency_exchange</span>
        Process refund
      </button>

      {open && (
        <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4" onClick={() => setOpen(false)}>
          <div className="glass-card inner-stroke rounded-2xl p-6 max-w-md w-full space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-error">currency_exchange</span>
              <h3 className="text-body-lg font-bold text-on-surface">Process a real refund</h3>
            </div>

            <div className="rounded-lg bg-error/[0.06] border border-error/25 p-3 text-[13px] text-on-surface flex items-start gap-2">
              <span className="material-symbols-outlined text-error text-[18px] mt-0.5">warning</span>
              <span>This <span className="font-bold">issues the money back through Whop</span> to the customer&apos;s card
                {payment.last4 ? <> ending <span className="font-semibold">{payment.last4}</span></> : null}. It cannot be undone.</span>
            </div>

            <div className="rounded-lg bg-surface-container border border-outline-variant p-3 flex items-center justify-between">
              <span className="text-[12px] uppercase tracking-wider text-on-surface-variant">Original payment</span>
              <span className="text-body-md font-bold text-on-surface">
                {fullAmt != null ? `$${money(fullAmt)} ${cur}` : "—"}
                {payment.brand ? <span className="text-on-surface-variant font-normal"> · {payment.brand}</span> : null}
              </span>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] uppercase tracking-wider text-on-surface-variant">Refund type</label>
              <div className="flex gap-2">
                {(["full", "partial"] as const).map((t) => (
                  <button key={t} type="button" onClick={() => setType(t)}
                    className={`px-4 py-2 rounded-lg text-[13px] font-bold border capitalize transition-all ${type === t ? "bg-primary/15 border-primary/30 text-primary" : "bg-surface-container border-outline-variant text-on-surface-variant hover:text-on-surface"}`}>
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {type === "partial" && (
              <div className="space-y-1">
                <label className="text-[11px] uppercase tracking-wider text-on-surface-variant">Amount ({cur}, in the charge currency)</label>
                <input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00"
                  className="w-full bg-surface-container-high border border-outline-variant rounded-lg px-3 py-2 text-on-surface text-body-md focus:outline-none focus:border-primary" />
              </div>
            )}

            <label className="flex items-start gap-2 cursor-pointer">
              <input type="checkbox" checked={supplierConfirmed} onChange={(e) => setSupplierConfirmed(e.target.checked)} className="mt-1 accent-primary" />
              <span className="text-[13px] text-on-surface">The supplier confirmed the merchandise was lost and authorized this refund.</span>
            </label>

            <div className="space-y-1">
              <label className="text-[11px] uppercase tracking-wider text-on-surface-variant">Reason (required)</label>
              <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3}
                className="w-full bg-surface-container-high border border-outline-variant rounded-lg px-3 py-2 text-on-surface text-body-md focus:outline-none focus:border-primary resize-y" />
            </div>

            {msg && (
              <div className={`rounded-lg p-3 flex items-start gap-2 border ${msg.tone === "ok" ? "bg-primary/5 border-primary/20" : "bg-error/5 border-error/20"}`}>
                <span className={`material-symbols-outlined text-[18px] ${msg.tone === "ok" ? "text-primary" : "text-error"}`}>{msg.tone === "ok" ? "check_circle" : "error"}</span>
                <span className={`text-body-md ${msg.tone === "ok" ? "text-primary" : "text-error"}`}>{msg.text}</span>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-1">
              <button type="button" onClick={() => setOpen(false)} className="px-5 py-2.5 rounded-xl font-bold text-on-surface-variant hover:text-on-surface">Cancel</button>
              <button type="button" onClick={submit} disabled={!canSubmit}
                className="bg-error hover:bg-error/90 text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 active:scale-95 disabled:opacity-50">
                <span className="material-symbols-outlined text-[18px]">currency_exchange</span>
                {busy ? "Refunding…" : `Refund $${money(shownAmt)} ${cur}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

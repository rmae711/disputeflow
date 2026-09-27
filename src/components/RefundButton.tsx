"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { money } from "@/lib/format";

// Record-only refund: marks the case refunded/partial with a reason + auto-tag
// and logs the timeline. No money moves — the actual refund is issued in Whop.
export default function RefundButton({
  disputeId,
  status,
  claimAmount,
}: {
  disputeId: string;
  status: string;
  claimAmount: number | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<"full" | "partial">("full");
  const [amount, setAmount] = useState<string>(claimAmount != null ? String(claimAmount) : "");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const alreadyRefunded = status === "refunded";

  async function submit() {
    setBusy(true);
    setMsg(null);
    const supabase = createClient();
    const amt = type === "partial" ? Number(amount) : (claimAmount ?? (Number(amount) || null));
    const { error } = await supabase.rpc("record_refund", {
      p_dispute_id: disputeId,
      p_type: type,
      p_amount: amt != null && !isNaN(Number(amt)) ? Number(amt) : null,
      p_reason: reason.trim() || null,
    });
    setBusy(false);
    if (error) {
      setMsg({ tone: "err", text: error.message });
      return;
    }
    setOpen(false);
    router.refresh();
  }

  if (alreadyRefunded) {
    return (
      <div className="flex items-center gap-2 text-error">
        <span className="material-symbols-outlined">paid</span>
        <span className="text-body-md font-semibold">Recorded as refunded.</span>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => { setOpen(true); setMsg(null); }}
        className="bg-surface-container-high border border-outline-variant text-on-surface px-5 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-surface-container-highest transition-all active:scale-95"
      >
        <span className="material-symbols-outlined text-[18px]">paid</span>
        Record refund
      </button>

      {open && (
        <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4" onClick={() => setOpen(false)}>
          <div className="glass-card inner-stroke rounded-2xl p-6 max-w-md w-full space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-on-surface">paid</span>
              <h3 className="text-body-lg font-bold text-on-surface">Record a refund</h3>
            </div>
            <p className="text-[12px] text-on-surface-variant">
              This records the decision (status → refunded, tag, timeline). <span className="text-on-surface font-semibold">No money is moved</span> — issue the actual refund in Whop.
            </p>

            <div className="space-y-1">
              <label className="text-[11px] uppercase tracking-wider text-on-surface-variant">Refund type</label>
              <div className="flex gap-2">
                {(["full", "partial"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setType(t)}
                    className={`px-4 py-2 rounded-lg text-[13px] font-bold border capitalize transition-all ${
                      type === t ? "bg-primary/15 border-primary/30 text-primary" : "bg-surface-container border-outline-variant text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] uppercase tracking-wider text-on-surface-variant">
                Amount {type === "full" && claimAmount != null ? `(full = $${money(claimAmount)})` : ""}
              </label>
              <input
                type="number"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                disabled={type === "full"}
                placeholder="0.00"
                className="w-full bg-surface-container-high border border-outline-variant rounded-lg px-3 py-2 text-on-surface text-body-md focus:outline-none focus:border-primary disabled:opacity-60"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] uppercase tracking-wider text-on-surface-variant">Reason</label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder="e.g. No POD available and customer escalated — refunding to avoid chargeback fee."
                className="w-full bg-surface-container-high border border-outline-variant rounded-lg px-3 py-2 text-on-surface text-body-md focus:outline-none focus:border-primary resize-y"
              />
            </div>

            {msg && (
              <div className={`rounded-lg p-3 flex items-start gap-2 border ${msg.tone === "ok" ? "bg-primary/5 border-primary/20" : "bg-error/5 border-error/20"}`}>
                <span className={`material-symbols-outlined text-[18px] ${msg.tone === "ok" ? "text-primary" : "text-error"}`}>
                  {msg.tone === "ok" ? "check_circle" : "error"}
                </span>
                <span className={`text-body-md ${msg.tone === "ok" ? "text-primary" : "text-error"}`}>{msg.text}</span>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-1">
              <button type="button" onClick={() => setOpen(false)} className="px-5 py-2.5 rounded-xl font-bold text-on-surface-variant hover:text-on-surface">
                Cancel
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={busy || (type === "partial" && (!amount || isNaN(Number(amount))))}
                className="bg-primary hover:bg-primary-container text-on-primary px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 active:scale-95 disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]">check</span>
                {busy ? "Recording…" : "Record refund"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

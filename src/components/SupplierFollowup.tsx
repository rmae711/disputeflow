"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Kind = "followup" | "cancel";

// Pings the suppliers (Evie & Morris) in the disputes-priority Slack channel.
// kind="followup" (parcel in transit) or kind="cancel" (order disputed while only
// Info-received → ask them to stop/cancel the shipment). Rendered in the tracking
// panel (contextually) and as a standalone action inside the dispute.
export default function SupplierFollowup({
  disputeId,
  kind = "followup",
  orderName = null,
  carrier = null,
  trackingNumber = null,
  trackingStatus = null,
  variant = "inline",
}: {
  disputeId: string;
  kind?: Kind;
  orderName?: string | null;
  carrier?: string | null;
  trackingNumber?: string | null;
  trackingStatus?: string | null;
  variant?: "inline" | "button";
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [sent, setSent] = useState(false);

  const cancel = kind === "cancel";
  const cta = cancel ? "Request cancellation to supplier" : "Ask supplier to follow up";
  const icon = cancel ? "block" : "forward_to_inbox";

  async function send() {
    setBusy(true);
    setMsg(null);
    const supabase = createClient();
    const { data, error } = await supabase.functions.invoke("supplier-followup", {
      body: { dispute_id: disputeId, kind, note: note.trim() || null },
    });
    setBusy(false);
    if (error || data?.ok === false) {
      setMsg({ tone: "err", text: data?.error || error?.message || "Couldn't send the request." });
      return;
    }
    if (!data?.slack) {
      setMsg({ tone: "err", text: data?.slack_configured === false ? "Supplier Slack channel isn't configured yet." : "Slack didn't accept the message." });
      return;
    }
    setSent(true);
    setMsg({ tone: "ok", text: cancel ? "Cancellation request sent to the suppliers." : "Sent to the suppliers in Slack." });
  }

  const btnClass = cancel
    ? "border-error/30 bg-error/10 text-error hover:bg-error/20"
    : "border-[#f5b445]/30 bg-[#f5b445]/10 text-[#f5b445] hover:bg-[#f5b445]/20";

  return (
    <>
      <button
        type="button"
        onClick={() => { setOpen(true); setMsg(null); setSent(false); }}
        className={`${variant === "inline" ? "mt-1 w-full" : ""} flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 font-bold text-[13px] transition-all active:scale-95 ${btnClass}`}
      >
        <span className="material-symbols-outlined text-[18px]">{icon}</span>
        {cta}
      </button>

      {open && (
        <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4" onClick={() => setOpen(false)}>
          <div className="glass-card inner-stroke rounded-2xl p-6 max-w-md w-full space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2">
              <span className={`material-symbols-outlined ${cancel ? "text-error" : "text-[#f5b445]"}`}>{cancel ? "block" : "local_shipping"}</span>
              <h3 className="text-body-lg font-bold text-on-surface">{cancel ? "Request cancellation from the supplier?" : "Follow up with the supplier?"}</h3>
            </div>
            <p className="text-body-md text-on-surface-variant">
              This pings <span className="text-on-surface font-semibold">Evie &amp; Morris</span> in the disputes-priority Slack channel
              {cancel ? " to cancel / hold this shipment before it dispatches." : " to chase this shipment."}
            </p>

            <div className="rounded-lg border border-outline-variant bg-surface-container/40 p-3 space-y-1 text-body-md">
              <div className="flex justify-between gap-3"><span className="text-on-surface-variant">Order</span><span className="text-on-surface font-semibold">{orderName || "—"}</span></div>
              <div className="flex justify-between gap-3"><span className="text-on-surface-variant">Carrier</span><span className="text-on-surface truncate max-w-[60%]">{carrier || "—"}{trackingNumber ? ` · ${trackingNumber}` : ""}</span></div>
              <div className="flex justify-between gap-3"><span className="text-on-surface-variant">Status</span><span className="text-on-surface">{trackingStatus || (cancel ? "Info received" : "In transit")}</span></div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] uppercase tracking-wider text-on-surface-variant">Note (optional)</label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                placeholder={cancel ? "e.g. Customer disputed as fraud — stop dispatch, we'll refund." : "e.g. Customer disputing non-receipt — need an updated ETA / proof of movement."}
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
                {sent ? "Close" : "Cancel"}
              </button>
              {!sent && (
                <button
                  type="button"
                  onClick={send}
                  disabled={busy}
                  className={`px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 active:scale-95 disabled:opacity-60 text-black ${cancel ? "bg-error text-on-primary hover:bg-error/90" : "bg-[#f5b445] hover:bg-[#f5b445]/90"}`}
                >
                  <span className="material-symbols-outlined text-[18px]">send</span>
                  {busy ? "Sending…" : cancel ? "Send cancellation" : "Send to suppliers"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Shown when the auto-matcher didn't link an order. The agent types the Shopify
// order number and we look it up + attach it (with live tracking).
export default function ManualLinkOrder({ disputeId }: { disputeId: string }) {
  const router = useRouter();
  const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  async function link() {
    if (!ref.trim()) return;
    setBusy(true);
    setMsg(null);
    const supabase = createClient();
    const { data, error } = await supabase.functions.invoke("manual-link", {
      body: { dispute_id: disputeId, order_ref: ref.trim() },
    });
    setBusy(false);
    if (error || data?.ok === false || data?.error) {
      setMsg({ tone: "err", text: data?.reason || data?.error || error?.message || "Couldn't find that order." });
      return;
    }
    setMsg({ tone: "ok", text: `Linked ${data?.order ?? ref.trim()}.` });
    router.refresh();
  }

  return (
    <div className="glass-card inner-stroke rounded-xl p-5 space-y-4">
      <div className="flex items-center gap-3">
        <span className="material-symbols-outlined text-on-surface-variant">link_off</span>
        <div>
          <p className="text-on-surface text-body-md font-semibold">No Shopify order linked</p>
          <p className="text-[12px] text-on-surface-variant">Enter the order number to attach it manually.</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <input
          className="flex-1 min-w-[180px] bg-[#050505] border border-[#222222] rounded-lg px-4 py-3 text-on-surface text-body-md placeholder:text-on-surface-variant/40 focus:border-primary/50 outline-none"
          value={ref}
          onChange={(e) => setRef(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") link(); }}
          placeholder="#HW1234567 or Shopify order id"
        />
        <button
          type="button"
          onClick={link}
          disabled={busy || !ref.trim()}
          className="bg-primary hover:bg-primary-container text-on-primary px-5 py-3 rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95 disabled:opacity-60"
        >
          <span className="material-symbols-outlined text-[18px]">add_link</span>
          {busy ? "Linking…" : "Link order"}
        </button>
      </div>
      {msg && (
        <div className={`rounded-lg p-3 flex items-center gap-2 border ${msg.tone === "ok" ? "bg-primary/5 border-primary/20" : "bg-error/5 border-error/20"}`}>
          <span className={`material-symbols-outlined text-[18px] ${msg.tone === "ok" ? "text-primary" : "text-error"}`}>{msg.tone === "ok" ? "check_circle" : "error"}</span>
          <span className={`text-body-md ${msg.tone === "ok" ? "text-primary" : "text-error"}`}>{msg.text}</span>
        </div>
      )}
    </div>
  );
}

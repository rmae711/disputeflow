"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const STATUSES = ["Delivered", "Out for delivery", "In transit", "Info received", "Exception", "Failed attempt"];

// Paste a Shopify order link (links the order from our records) OR a tracking link
// (attaches carrier + tracking number + delivery status as evidence). Auto-detected.
export default function AttachLink({ disputeId }: { disputeId: string }) {
  const router = useRouter();
  const [link, setLink] = useState("");
  const [status, setStatus] = useState("Delivered");
  const [carrier, setCarrier] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  const looksShopify = /shopify\.com|\/orders\/\d/.test(link);

  async function submit() {
    if (!link.trim()) return;
    setBusy(true);
    setMsg(null);
    const supabase = createClient();
    const { data, error } = await supabase.functions.invoke("attach-link", {
      body: { dispute_id: disputeId, link: link.trim(), status, carrier: carrier.trim() || null },
    });
    setBusy(false);
    if (error || data?.ok === false) {
      setMsg({ tone: "err", text: data?.error || error?.message || "Couldn't attach that link." });
      return;
    }
    if (data?.type === "shopify_order") {
      setMsg({ tone: "ok", text: `Linked order ${data.order}${data.tracking?.status ? ` · tracking: ${data.tracking.status}` : ""}.` });
    } else {
      setMsg({ tone: "ok", text: `Tracking attached — ${data.tracking?.carrier ?? "carrier"}${data.tracking?.number ? ` ${data.tracking.number}` : ""} · ${data.tracking?.status}.` });
    }
    setLink("");
    router.refresh();
  }

  return (
    <div className="glass-card inner-stroke rounded-xl p-5 space-y-3">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-primary">add_link</span>
        <h3 className="font-headline-md text-body-md font-bold">Attach a link</h3>
        <span className="text-[12px] text-on-surface-variant">Shopify order or tracking URL</span>
      </div>
      <input
        value={link}
        onChange={(e) => setLink(e.target.value)}
        placeholder="Paste a Shopify order link or a carrier / ParcelPanel tracking link"
        className="w-full bg-surface-container-high border border-outline-variant rounded-lg px-3 py-2 text-on-surface text-body-md focus:outline-none focus:border-primary"
      />
      {link && !looksShopify && (
        <div className="flex gap-2 flex-wrap">
          <label className="flex-1 min-w-[140px] space-y-1">
            <span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Delivery status</span>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full bg-surface-container-high border border-outline-variant rounded-lg px-3 py-2 text-on-surface text-body-md focus:outline-none focus:border-primary">
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label className="flex-1 min-w-[140px] space-y-1">
            <span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Carrier (optional)</span>
            <input value={carrier} onChange={(e) => setCarrier(e.target.value)} placeholder="auto-detect" className="w-full bg-surface-container-high border border-outline-variant rounded-lg px-3 py-2 text-on-surface text-body-md focus:outline-none focus:border-primary" />
          </label>
        </div>
      )}
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] text-on-surface-variant/70">
          {link ? (looksShopify ? "Detected: Shopify order — will link from our records." : "Detected: tracking link — will attach delivery evidence.") : "We auto-detect the link type."}
        </p>
        <button type="button" onClick={submit} disabled={busy || !link.trim()} className="bg-primary/10 text-primary border border-primary/25 px-4 py-2 rounded-lg font-bold text-[13px] flex items-center gap-1.5 hover:bg-primary/20 transition-all active:scale-95 disabled:opacity-50">
          <span className="material-symbols-outlined text-[16px]">bolt</span>
          {busy ? "Enriching…" : "Attach & enrich"}
        </button>
      </div>
      {msg && (
        <div className={`rounded-lg p-3 flex items-start gap-2 border ${msg.tone === "ok" ? "bg-primary/5 border-primary/20" : "bg-error/5 border-error/20"}`}>
          <span className={`material-symbols-outlined text-[18px] ${msg.tone === "ok" ? "text-primary" : "text-error"}`}>{msg.tone === "ok" ? "check_circle" : "error"}</span>
          <span className={`text-body-md ${msg.tone === "ok" ? "text-primary" : "text-error"}`}>{msg.text}</span>
        </div>
      )}
    </div>
  );
}

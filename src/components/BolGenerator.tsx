"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Generates a Bill of Lading PDF from the linked order + tracking and attaches it
// to the Supporting-evidence slot (uncategorized). Real data only — no fabricated GPS/POD.
export default function BolGenerator({ disputeId, delivered }: { disputeId: string; delivered: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  async function generate() {
    setBusy(true);
    setMsg(null);
    const supabase = createClient();
    const { data, error } = await supabase.functions.invoke("whop-bol-generate", { body: { dispute_id: disputeId, mode: "attach" } });
    setBusy(false);
    if (error || data?.ok === false || data?.error) {
      setMsg({ tone: "err", text: data?.error || error?.message || "Couldn't generate the BOL." });
      return;
    }
    setMsg({ tone: "ok", text: `Bill of Lading generated and attached to Supporting evidence${data?.delivered ? " (delivery confirmed)" : ""}.` });
    router.refresh();
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-primary">local_shipping</span>
        <h2 className="font-headline-md text-body-lg font-bold">Bill of Lading</h2>
      </div>
      <div className="glass-card inner-stroke rounded-xl p-5 space-y-4">
        <p className="text-[12px] text-on-surface-variant">
          Builds a BOL PDF from the linked order and carrier tracking (items, addresses, carrier, tracking #, delivery status)
          and attaches it under <span className="text-on-surface">Supporting evidence</span> below. Uses real records only.
        </p>
        <div className="flex items-center gap-3 flex-wrap">
          <button type="button" onClick={generate} disabled={busy}
            className="bg-primary hover:bg-primary-container text-on-primary px-5 py-3 rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95 shadow-[0_0_20px_rgba(78,222,163,0.2)] disabled:opacity-60">
            <span className="material-symbols-outlined text-[18px]">local_shipping</span>
            {busy ? "Generating…" : "Generate Bill of Lading"}
          </button>
          {delivered && !msg && <span className="text-[12px] text-primary">Tracking shows delivered — strong evidence.</span>}
        </div>
        {msg && (
          <div className={`rounded-lg p-3 flex items-start gap-2 border ${msg.tone === "ok" ? "bg-primary/5 border-primary/20" : "bg-error/5 border-error/20"}`}>
            <span className={`material-symbols-outlined text-[18px] ${msg.tone === "ok" ? "text-primary" : "text-error"}`}>
              {msg.tone === "ok" ? "check_circle" : "error"}
            </span>
            <span className={`text-body-md ${msg.tone === "ok" ? "text-primary" : "text-error"}`}>{msg.text}</span>
          </div>
        )}
      </div>
    </section>
  );
}

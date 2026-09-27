"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Agent's own case analysis. Saved to the dispute and used by the AI as the PRIMARY
// reference when generating the rebuttal (whop-evidence-generate). Write your read of
// the case here BEFORE clicking Generate Evidence.
export default function AgentAnalysis({ disputeId, initial }: { disputeId: string; initial?: string | null }) {
  const router = useRouter();
  const [text, setText] = useState(initial ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const dirty = text !== (initial ?? "");

  async function save() {
    setBusy(true); setMsg(null);
    const { error } = await createClient().rpc("save_agent_analysis", { p_dispute: disputeId, p_text: text });
    setBusy(false);
    if (error) { setMsg(error.message); return; }
    setMsg("Saved ✓ — the AI will use this when you Generate Evidence.");
    router.refresh();
  }

  return (
    <section className="rounded-xl border border-[#4cd7f6]/25 bg-[#4cd7f6]/[0.05] p-5 space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="material-symbols-outlined text-[#4cd7f6]">psychology</span>
        <h2 className="font-headline-md text-body-lg font-bold text-on-surface">Your analysis</h2>
        <span className="text-[11px] text-on-surface-variant">feeds the AI rebuttal as the primary reference</span>
      </div>
      <p className="text-[12px] text-on-surface-variant">
        Write your read of this case — what happened, the angle to argue, what to lead with, what to avoid. The AI will follow your steering when you generate evidence. Don&apos;t attach the customer&apos;s complaint or promise refunds; point to delivery proof and the order facts.
      </p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={5}
        placeholder="e.g. Tracking shows Delivered to the billing address on Jul 19 — lead with proof of delivery + AVS match. Customer's 'not as described' claim has no completed return; cite the 30-day return window was never used. Do NOT concede quality."
        className="w-full rounded-lg bg-surface-container border border-outline-variant px-3 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:border-[#4cd7f6]/50 resize-y"
      />
      <div className="flex items-center gap-3">
        <button type="button" onClick={save} disabled={busy || !dirty}
          className="bg-[#4cd7f6]/10 text-[#4cd7f6] border border-[#4cd7f6]/30 px-4 py-2 rounded-lg font-bold text-[13px] flex items-center gap-1.5 hover:bg-[#4cd7f6]/20 transition-all active:scale-95 disabled:opacity-50">
          <span className="material-symbols-outlined text-[16px]">save</span>
          {busy ? "Saving…" : dirty ? "Save analysis" : "Saved"}
        </button>
        {msg && <span className="text-[12px] text-on-surface-variant">{msg}</span>}
      </div>
    </section>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// For cases the agent had to handle straight in the Whop dashboard (e.g. couldn't
// be fully enriched here). Marks the case answered so it still counts toward the
// agent's productivity, without pushing evidence through CaseFlow.
export default function AnsweredInWhop({ disputeId, status }: { disputeId: string; status: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Once it's out of the actionable state, the Submit panel already shows the result.
  if (["submitted", "won", "lost", "refunded", "closed"].includes(status)) return null;

  async function confirm() {
    setBusy(true);
    setErr(null);
    const supabase = createClient();
    const { error } = await supabase.rpc("mark_answered_in_whop", { p_dispute_id: disputeId });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => { setOpen(true); setErr(null); }}
        className="w-full sm:w-auto bg-surface-container-high border border-outline-variant text-on-surface px-5 py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-surface-container-highest transition-all active:scale-95"
      >
        <span className="material-symbols-outlined text-[18px]">task_alt</span>
        Answered directly in Whop
      </button>

      {open && (
        <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4" onClick={() => setOpen(false)}>
          <div className="glass-card inner-stroke rounded-2xl p-6 max-w-md w-full space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">task_alt</span>
              <h3 className="text-body-lg font-bold text-on-surface">Mark answered in Whop?</h3>
            </div>
            <p className="text-body-md text-on-surface-variant">
              Use this when you responded to this dispute <span className="text-on-surface font-semibold">directly in the Whop dashboard</span>.
              It marks the case answered and counts toward your stats — it does <span className="text-on-surface font-semibold">not</span> submit any evidence from CaseFlow.
            </p>
            {err && <p className="text-body-md text-error">{err}</p>}
            <div className="flex justify-end gap-3 pt-1">
              <button type="button" onClick={() => setOpen(false)} className="px-5 py-2.5 rounded-xl font-bold text-on-surface-variant hover:text-on-surface">
                Cancel
              </button>
              <button
                type="button"
                onClick={confirm}
                disabled={busy}
                className="bg-primary hover:bg-primary-container text-on-primary px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 active:scale-95 disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]">check</span>
                {busy ? "Saving…" : "Yes, mark answered"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

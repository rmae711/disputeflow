"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const OUTCOMES: { key: string; label: string; tone: "ok" | "bad" | "neutral" }[] = [
  { key: "refunded", label: "Refunded (full)", tone: "ok" },
  { key: "partial_refund", label: "Partial refund", tone: "ok" },
  { key: "replacement", label: "Replacement sent", tone: "ok" },
  { key: "reshipped", label: "Reshipped", tone: "ok" },
  { key: "denied", label: "Denied", tone: "bad" },
  { key: "resolved", label: "Resolved / withdrawn", tone: "neutral" },
  { key: "escalated", label: "Escalated to dispute", tone: "bad" },
];

// Agents tag the outcome of a resolution case manually (the SDK can't accept/deny,
// and Whop doesn't close it here). Tagging clears it from the active queue.
export default function ResolutionOutcome({
  caseId,
  initialOutcome,
  initialNote,
}: {
  caseId: string;
  initialOutcome: string | null;
  initialNote: string | null;
}) {
  const router = useRouter();
  const [outcome, setOutcome] = useState<string | null>(initialOutcome);
  const [note, setNote] = useState(initialNote ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function set(key: string | "") {
    setBusy(key || "clear");
    setErr(null);
    const supabase = createClient();
    const { data, error } = await supabase.functions.invoke("resolution-outcome", {
      body: { case_id: caseId, outcome: key, note: note.trim() || null },
    });
    setBusy(null);
    if (error || data?.ok === false) { setErr(data?.error || error?.message || "Couldn't save the outcome."); return; }
    setOutcome(key || null);
    router.refresh();
  }

  const current = OUTCOMES.find((o) => o.key === outcome);

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-primary">verified</span>
        <h2 className="font-headline-md text-body-lg font-bold">Outcome</h2>
      </div>
      <div className="glass-card inner-stroke rounded-xl p-5 space-y-4">
        {current ? (
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <span className={`material-symbols-outlined ${current.tone === "ok" ? "text-primary" : current.tone === "bad" ? "text-error" : "text-on-surface-variant"}`}>
                {current.tone === "ok" ? "check_circle" : current.tone === "bad" ? "cancel" : "task_alt"}
              </span>
              <span className="text-on-surface font-semibold">Tagged: {current.label}</span>
            </div>
            <button type="button" onClick={() => set("")} disabled={busy !== null}
              className="text-[13px] text-on-surface-variant hover:text-on-surface underline">Clear / re-open</button>
          </div>
        ) : (
          <p className="text-body-md text-on-surface-variant">
            After you resolve this with the customer, tag the outcome here. This closes it out on the agent platform (removes it from the active queue).
          </p>
        )}

        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Optional note (e.g. amount agreed, reference)"
          className="w-full bg-[#050505] border border-[#222222] rounded-lg px-4 py-2.5 text-on-surface text-body-md placeholder:text-on-surface-variant/40 focus:border-primary/50 outline-none"
        />

        <div className="flex flex-wrap gap-2">
          {OUTCOMES.map((o) => (
            <button key={o.key} type="button" onClick={() => set(o.key)} disabled={busy !== null}
              className={`px-3 py-2 rounded-lg font-bold text-[13px] border transition-all active:scale-95 disabled:opacity-60 ${
                outcome === o.key
                  ? "bg-primary text-on-primary border-primary"
                  : "bg-surface-container-high border-outline-variant text-on-surface hover:bg-surface-container-highest"
              }`}>
              {busy === o.key ? "Saving…" : o.label}
            </button>
          ))}
        </div>

        {err && (
          <div className="rounded-lg p-3 flex items-center gap-2 border bg-error/5 border-error/20">
            <span className="material-symbols-outlined text-[18px] text-error">error</span>
            <span className="text-body-md text-error">{err}</span>
          </div>
        )}
      </div>
    </section>
  );
}

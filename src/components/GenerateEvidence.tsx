"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// One-click AI pre-fill of the six rebuttal sections, tailored to the dispute
// reason code. Writes to external_data.evidence_overrides, then refreshes so the
// answer form below loads the generated text (still fully editable before submit).
export default function GenerateEvidence({
  disputeId,
  reasonCode,
  alreadyGenerated,
}: {
  disputeId: string;
  reasonCode: string | null;
  alreadyGenerated: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  async function generate() {
    setBusy(true);
    setMsg(null);
    const supabase = createClient();
    const { data, error } = await supabase.functions.invoke("whop-evidence-generate", {
      body: { dispute_id: disputeId, mode: "save" },
    });
    setBusy(false);
    if (error || data?.ok === false || data?.error) {
      setMsg({ tone: "err", text: data?.error || error?.message || "Couldn't generate. Check the Anthropic key." });
      return;
    }
    setMsg({ tone: "ok", text: "Draft generated. Review the fields below, edit if needed, then stage/submit." });
    router.refresh();
  }

  return (
    <div className="glass-card inner-stroke rounded-xl p-5 space-y-4">
      <div className="flex items-center gap-3">
        <span className="material-symbols-outlined text-primary">auto_awesome</span>
        <div>
          <p className="text-on-surface text-body-md font-semibold">AI rebuttal draft</p>
          <p className="text-[12px] text-on-surface-variant">
            Fills the six sections below from the order facts, tailored to{" "}
            <span className="text-on-surface">{reasonCode || "the dispute reason"}</span>. You review before submitting.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={generate}
          disabled={busy}
          className="bg-primary hover:bg-primary-container text-on-primary px-5 py-3 rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95 shadow-[0_0_20px_rgba(78,222,163,0.2)] disabled:opacity-60"
        >
          <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
          {busy ? "Generating…" : alreadyGenerated ? "Regenerate draft" : "Generate rebuttal"}
        </button>
        {alreadyGenerated && !msg && (
          <span className="text-[12px] text-on-surface-variant">A draft already exists — regenerate to overwrite the six sections.</span>
        )}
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
  );
}

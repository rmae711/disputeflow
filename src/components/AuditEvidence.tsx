"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Doc = { name?: string; is?: string; verdict?: "helps" | "neutral" | "hurts"; why?: string };
type Analysis = { docs?: Doc[]; overall_score?: number; self_defeating?: boolean; top_issues?: string[]; fix?: string };

const vChip: Record<string, string> = {
  helps: "bg-primary/10 text-primary border-primary/25",
  neutral: "bg-surface-container-high text-on-surface-variant border-outline-variant",
  hurts: "bg-error/10 text-error border-error/25",
};

// Manager/agent runs an AI audit of the documents attached to this case BEFORE
// submitting to the bank — catches self-defeating evidence (customer complaints,
// money-back policies, wrong-product templates, no real proof of delivery).
export default function AuditEvidence({ disputeId }: { disputeId: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [a, setA] = useState<Analysis | null>(null);
  const [noDocs, setNoDocs] = useState(false);

  async function run() {
    setBusy(true); setErr(null); setA(null); setNoDocs(false);
    const { data, error } = await createClient().functions.invoke("evidence-audit", { body: { dispute_id: disputeId } });
    setBusy(false);
    if (error || data?.ok === false) { setErr(data?.error || error?.message || "Audit failed."); return; }
    if (data?.no_docs) { setNoDocs(true); return; }
    setA((data?.analysis ?? null) as Analysis);
  }

  const score = a?.overall_score ?? null;
  const scoreTone = score == null ? "text-on-surface-variant" : score >= 4 ? "text-primary" : score >= 3 ? "text-amber-500" : "text-error";

  return (
    <section className="rounded-xl border border-outline-variant bg-surface-container/40 p-5 space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">fact_check</span>
          <h2 className="font-headline-md text-body-lg font-bold text-on-surface">Audit evidence</h2>
          <span className="text-[11px] text-on-surface-variant">check the attached docs before you submit</span>
        </div>
        <button type="button" onClick={run} disabled={busy}
          className="bg-surface-container-high border border-outline-variant text-on-surface px-4 py-2 rounded-lg font-bold text-[13px] flex items-center gap-1.5 hover:bg-surface-container-highest transition-all active:scale-95 disabled:opacity-60">
          <span className="material-symbols-outlined text-[16px]">{busy ? "hourglass_empty" : "fact_check"}</span>
          {busy ? "Reading the documents…" : "Run audit"}
        </button>
      </div>

      {err && <div className="rounded-lg p-3 border bg-error/5 border-error/20 text-error text-body-md flex items-center gap-2"><span className="material-symbols-outlined text-[18px]">error</span>{err}</div>}
      {noDocs && <div className="rounded-lg p-3 border bg-amber-400/5 border-amber-400/20 text-amber-500 text-body-md">No documents attached yet — attach real proof of delivery + the order record first.</div>}

      {a && (
        <div className="space-y-3">
          <div className="flex items-center gap-3 flex-wrap">
            <span className={`text-3xl font-bold ${scoreTone}`}>{score ?? "—"}<span className="text-body-md text-on-surface-variant">/5</span></span>
            {a.self_defeating && <span className="font-label-mono text-[11px] uppercase px-2 py-1 rounded bg-error/15 text-error border border-error/30">⚠ self-defeating evidence</span>}
          </div>
          <div className="space-y-1.5">
            {(a.docs ?? []).map((doc, i) => (
              <div key={i} className="flex items-start gap-2">
                <span className={`font-label-mono text-[9px] uppercase px-1.5 py-0.5 rounded border shrink-0 mt-0.5 ${vChip[doc.verdict ?? "neutral"]}`}>{doc.verdict ?? "—"}</span>
                <p className="text-[13px] text-on-surface"><span className="font-semibold">{doc.name}</span>{doc.is ? ` — ${doc.is}` : ""}{doc.why ? <span className="text-on-surface-variant"> · {doc.why}</span> : ""}</p>
              </div>
            ))}
          </div>
          {(a.top_issues ?? []).length > 0 && (
            <div>
              <p className="font-label-mono text-[10px] uppercase tracking-wider text-on-surface-variant mb-1">Issues</p>
              <ul className="space-y-1">
                {(a.top_issues ?? []).map((it, i) => (
                  <li key={i} className="flex items-start gap-2 text-[13px] text-on-surface"><span className="material-symbols-outlined text-error text-[16px] mt-0.5">priority_high</span><span>{it}</span></li>
                ))}
              </ul>
            </div>
          )}
          {a.fix && <div className="rounded-lg bg-primary/[0.06] border border-primary/20 p-3 text-[13px] text-on-surface"><span className="font-bold text-primary">Fix: </span>{a.fix}</div>}
        </div>
      )}
    </section>
  );
}

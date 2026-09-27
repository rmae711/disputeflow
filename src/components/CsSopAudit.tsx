"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Finding = { sop_rule: string; what_happened: string; quoted_message?: string; severity: "low" | "medium" | "high" | "critical" };
type Audit = {
  applicable_sop?: string;
  verdict?: "followed" | "partial" | "failed" | "insufficient_info";
  responded_within_sla?: boolean | null;
  chargeback_threat_present?: boolean;
  findings?: Finding[];
  suggested_cs_agent?: string | null;
  summary?: string;
  audited_at?: string;
  no_conversation?: boolean;
};

const VERDICT: Record<string, { label: string; cls: string; icon: string }> = {
  followed: { label: "SOP followed", cls: "bg-primary/10 text-primary border-primary/30", icon: "verified" },
  partial: { label: "Partially followed", cls: "bg-amber-400/10 text-amber-500 border-amber-400/30", icon: "rule" },
  failed: { label: "SOP not followed", cls: "bg-error/10 text-error border-error/30", icon: "gpp_bad" },
  insufficient_info: { label: "Not enough info", cls: "bg-surface-container text-on-surface-variant border-outline-variant", icon: "help" },
};
const SEV: Record<string, string> = {
  low: "bg-surface-container text-on-surface-variant border-outline-variant",
  medium: "bg-amber-400/10 text-amber-500 border-amber-400/30",
  high: "bg-orange-500/10 text-orange-500 border-orange-500/30",
  critical: "bg-error/10 text-error border-error/30",
};
const SOP_LABEL: Record<string, string> = {
  delivery_dnr: "Delivery / DNR", defect_incorrect: "Defect / incorrect item", refund_exchange: "Refund & exchange",
  cancellation: "Cancellation", chargeback_prevention: "Chargeback prevention", general: "General CS",
};

// Audits the CS team's handling of this customer against the CS SOP (from the
// Zendesk conversation) and lets the dispute agent flag deviations to QA Coach.
export default function CsSopAudit({ disputeId, initialAudit, authors }: { disputeId: string; initialAudit?: Audit | null; authors: string[] }) {
  const [audit, setAudit] = useState<Audit | null>(initialAudit ?? null);
  const [busy, setBusy] = useState(false);
  const [flagBusy, setFlagBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  async function run() {
    setBusy(true); setMsg(null);
    const supabase = createClient();
    const { data, error } = await supabase.functions.invoke("cs-sop-audit", { body: { dispute_id: disputeId } });
    setBusy(false);
    if (error || data?.ok === false) { setMsg({ tone: "err", text: data?.error || error?.message || "Audit failed." }); return; }
    setAudit(data as Audit);
  }

  async function flag() {
    if (!audit) return;
    const sevRank = { low: 1, medium: 2, high: 3, critical: 4 } as Record<string, number>;
    const worst = (audit.findings ?? []).reduce((a, f) => (sevRank[f.severity] > sevRank[a] ? f.severity : a), "medium" as string);
    const agent = audit.suggested_cs_agent || authors[0] || "";
    const detail = (audit.findings ?? []).map((f) => `• ${f.sop_rule}: ${f.what_happened}`).join("\n");
    const summary = `[SOP audit — ${audit.verdict}] ${audit.summary ?? ""}${detail ? `\n${detail}` : ""}`.slice(0, 1800);
    setFlagBusy(true); setMsg(null);
    const supabase = createClient();
    const { data, error } = await supabase.functions.invoke("cs-feedback", {
      body: { dispute_id: disputeId, cs_agent: agent, severity: worst, summary },
    });
    setFlagBusy(false);
    if (error || data?.ok === false) { setMsg({ tone: "err", text: data?.error || error?.message || "Couldn't send to QA Coach." }); return; }
    setMsg({ tone: "ok", text: `Flagged to QA Coach${data?.coach?.matched ? " (agent matched)" : ""}${data?.slack ? " · Slack" : ""}.` });
  }

  const v = VERDICT[audit?.verdict ?? "insufficient_info"];
  const failed = audit && (audit.verdict === "failed" || audit.verdict === "partial") && (audit.findings?.length ?? 0) > 0;

  return (
    <section className="rounded-xl border border-outline-variant bg-surface-container/40 overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-5 py-3.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="material-symbols-outlined text-on-surface-variant">fact_check</span>
          <span className="font-headline-md text-body-lg font-bold text-on-surface">CS SOP check</span>
          {audit && !audit.no_conversation && (
            <span className={`font-label-mono text-[11px] uppercase px-2 py-0.5 rounded border ${v.cls}`}>
              <span className="material-symbols-outlined text-[13px] align-middle mr-1">{v.icon}</span>{v.label}
            </span>
          )}
          {audit?.chargeback_threat_present && (
            <span className="font-label-mono text-[11px] uppercase px-2 py-0.5 rounded border bg-error/10 text-error border-error/30">⚠ chargeback threat in chat</span>
          )}
        </div>
        <button type="button" onClick={run} disabled={busy} className="bg-surface-container-high border border-outline-variant text-on-surface px-3.5 py-2 rounded-lg font-bold text-[13px] flex items-center gap-1.5 hover:border-primary transition-all active:scale-95 disabled:opacity-50 shrink-0">
          <span className="material-symbols-outlined text-[16px]">{busy ? "hourglass_top" : "search_insights"}</span>
          {busy ? "Auditing…" : audit ? "Re-audit" : "Audit CS handling"}
        </button>
      </div>

      {audit && (
        <div className="px-5 pb-5 space-y-3">
          {audit.no_conversation ? (
            <p className="text-body-md text-on-surface-variant">No customer conversation found — nothing to audit.</p>
          ) : (
            <>
              {audit.summary && <p className="text-body-md text-on-surface">{audit.summary}</p>}
              <div className="flex items-center gap-3 text-[12px] text-on-surface-variant">
                {audit.applicable_sop && <span>SOP: <span className="text-on-surface">{SOP_LABEL[audit.applicable_sop] ?? audit.applicable_sop}</span></span>}
                {audit.responded_within_sla === false && <span className="text-amber-500">· replies over 2h SLA</span>}
                {audit.suggested_cs_agent && <span>· likely: <span className="text-on-surface">{audit.suggested_cs_agent}</span></span>}
              </div>

              {(audit.findings?.length ?? 0) > 0 && (
                <ul className="space-y-2">
                  {audit.findings!.map((f, i) => (
                    <li key={i} className="rounded-lg border border-outline-variant bg-surface-container/60 p-3 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`font-label-mono text-[10px] uppercase px-1.5 py-0.5 rounded border ${SEV[f.severity]}`}>{f.severity}</span>
                        <span className="font-semibold text-on-surface text-[13px]">{f.sop_rule}</span>
                      </div>
                      <p className="text-[13px] text-on-surface-variant">{f.what_happened}</p>
                      {f.quoted_message && <p className="text-[12px] text-on-surface-variant/80 border-l-2 border-outline-variant pl-2 italic">“{f.quoted_message}”</p>}
                    </li>
                  ))}
                </ul>
              )}

              {failed && (
                <button type="button" onClick={flag} disabled={flagBusy} className="bg-error/10 border border-error/25 text-error px-4 py-2 rounded-lg font-bold text-[13px] flex items-center gap-1.5 hover:bg-error/20 transition-all active:scale-95 disabled:opacity-50">
                  <span className="material-symbols-outlined text-[16px]">flag</span>
                  {flagBusy ? "Sending…" : "Flag these to QA Coach"}
                </button>
              )}
            </>
          )}
          {msg && (
            <div className={`rounded-lg p-3 flex items-start gap-2 border ${msg.tone === "ok" ? "bg-primary/5 border-primary/20" : "bg-error/5 border-error/20"}`}>
              <span className={`material-symbols-outlined text-[18px] ${msg.tone === "ok" ? "text-primary" : "text-error"}`}>{msg.tone === "ok" ? "check_circle" : "error"}</span>
              <span className={`text-body-md ${msg.tone === "ok" ? "text-primary" : "text-error"}`}>{msg.text}</span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

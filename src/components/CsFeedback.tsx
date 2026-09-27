"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const SEVERITIES = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "critical", label: "Critical" },
];

// Flag the CS agent whose handling led to this dispute. Sends to Slack + the QA
// Coach coaching app via the cs-feedback edge function. `authors` are the agent-
// side names auto-detected from the Zendesk thread (editable — the responsible
// agent isn't always the last replier).
export default function CsFeedback({ disputeId, authors }: { disputeId: string; authors: string[] }) {
  const [open, setOpen] = useState(false);
  const [csAgent, setCsAgent] = useState(authors[0] ?? "");
  const [severity, setSeverity] = useState("medium");
  const [summary, setSummary] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  async function send() {
    if (!csAgent.trim() || !summary.trim()) {
      setMsg({ tone: "err", text: "Add the CS agent and what went wrong." });
      return;
    }
    setBusy(true);
    setMsg(null);
    const supabase = createClient();
    const { data, error } = await supabase.functions.invoke("cs-feedback", {
      body: { dispute_id: disputeId, cs_agent: csAgent.trim(), severity, summary: summary.trim() },
    });
    setBusy(false);
    if (error || data?.ok === false) {
      setMsg({ tone: "err", text: data?.error || error?.message || "Couldn't send feedback." });
      return;
    }
    const parts = [] as string[];
    parts.push(data?.slack ? "sent to Slack" : data?.slack_configured === false ? "Slack not configured yet" : "Slack skipped");
    parts.push(
      data?.coach?.synced
        ? data?.coach?.matched
          ? "logged in QA Coach (agent matched)"
          : "logged in QA Coach (unmatched name)"
        : "QA Coach sync failed",
    );
    setMsg({ tone: "ok", text: `Feedback recorded — ${parts.join(" · ")}.` });
    setSummary("");
  }

  return (
    <>
      <button
        type="button"
        onClick={() => { setOpen(true); setMsg(null); setCsAgent(authors[0] ?? ""); }}
        className="bg-error/10 border border-error/25 text-error px-4 py-2 rounded-lg font-bold text-[13px] flex items-center gap-1.5 hover:bg-error/20 transition-all active:scale-95"
      >
        <span className="material-symbols-outlined text-[16px]">flag</span>
        Flag CS handling
      </button>

      {open && (
        <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4" onClick={() => setOpen(false)}>
          <div className="glass-card inner-stroke rounded-2xl p-6 max-w-md w-full space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-error">flag</span>
              <h3 className="text-body-lg font-bold text-on-surface">Flag CS handling</h3>
            </div>
            <p className="text-[12px] text-on-surface-variant">
              Sends to the CS Slack channel and the agent&apos;s QA Coach record. Use this when the support handling drove the customer to dispute.
            </p>

            <div className="space-y-1">
              <label className="text-[11px] uppercase tracking-wider text-on-surface-variant">CS agent</label>
              <input
                list="cs-agent-authors"
                value={csAgent}
                onChange={(e) => setCsAgent(e.target.value)}
                placeholder="Agent name"
                className="w-full bg-surface-container-high border border-outline-variant rounded-lg px-3 py-2 text-on-surface text-body-md focus:outline-none focus:border-primary"
              />
              <datalist id="cs-agent-authors">
                {authors.map((a) => <option key={a} value={a} />)}
              </datalist>
              {authors.length > 0 && (
                <p className="text-[11px] text-on-surface-variant/70">Detected from the conversation: {authors.join(", ")}</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-[11px] uppercase tracking-wider text-on-surface-variant">Severity</label>
              <div className="flex gap-2 flex-wrap">
                {SEVERITIES.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => setSeverity(s.value)}
                    className={`px-3 py-1.5 rounded-lg text-[12px] font-bold border transition-all ${
                      severity === s.value
                        ? "bg-error/15 border-error/30 text-error"
                        : "bg-surface-container border-outline-variant text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] uppercase tracking-wider text-on-surface-variant">What went wrong</label>
              <textarea
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                rows={4}
                placeholder="e.g. Promised a refund with no POD check, then went silent for 5 days."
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
                Close
              </button>
              <button
                type="button"
                onClick={send}
                disabled={busy}
                className="bg-error hover:bg-error/90 text-on-primary px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 active:scale-95 disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]">send</span>
                {busy ? "Sending…" : "Send feedback"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

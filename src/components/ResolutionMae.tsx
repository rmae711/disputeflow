"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Generates + shows Mc-Queen's editable "Mae" first-contact message for a
// resolution case. Mc-Queen reviews, tweaks, copies, and sends it themselves.
export default function ResolutionMae({
  caseId,
  initialDraft,
  initialCustomerMessage,
}: {
  caseId: string;
  initialDraft: string | null;
  initialCustomerMessage: string | null;
}) {
  const [draft, setDraft] = useState(initialDraft ?? "");
  const [customerMsg, setCustomerMsg] = useState(initialCustomerMessage ?? "");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function generate() {
    setBusy(true);
    setErr(null);
    const supabase = createClient();
    const { data, error } = await supabase.functions.invoke("whop-resolution-draft", {
      body: { case_id: caseId, mode: "save" },
    });
    setBusy(false);
    if (error || data?.ok === false || data?.error) {
      setErr(data?.error || error?.message || "Couldn't generate the message.");
      return;
    }
    setDraft(data.draft ?? "");
    if (data.customer_message) setCustomerMsg(data.customer_message);
  }

  async function copy() {
    await navigator.clipboard.writeText(draft);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-primary">auto_awesome</span>
        <h2 className="font-headline-md text-body-lg font-bold">Mae outreach message</h2>
      </div>

      {customerMsg && (
        <div className="glass-card inner-stroke rounded-xl p-4">
          <p className="text-[12px] uppercase tracking-wider text-on-surface-variant mb-1">What the customer said</p>
          <p className="text-body-md text-on-surface italic">“{customerMsg}”</p>
        </div>
      )}

      <div className="glass-card inner-stroke rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="text-[12px] text-on-surface-variant">
            Written in Mae&apos;s voice from the customer&apos;s own words + this store&apos;s real return policy. Review, edit, then send it yourself.
          </p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={generate} disabled={busy}
              className="bg-primary hover:bg-primary-container text-on-primary px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95 disabled:opacity-60">
              <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
              {busy ? "Writing…" : draft ? "Regenerate" : "Generate Mae message"}
            </button>
            {draft && (
              <button type="button" onClick={copy}
                className="bg-surface-container-high border border-outline-variant text-on-surface px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 hover:bg-surface-container-highest transition-all active:scale-95">
                <span className="material-symbols-outlined text-[18px]">{copied ? "check" : "content_copy"}</span>
                {copied ? "Copied" : "Copy"}
              </button>
            )}
          </div>
        </div>

        {draft ? (
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={16}
            className="w-full bg-[#050505] border border-[#222222] rounded-lg px-4 py-3 text-on-surface text-body-md leading-relaxed focus:border-primary/50 outline-none resize-y whitespace-pre-wrap"
          />
        ) : (
          <p className="text-body-md text-on-surface-variant">No draft yet — hit <span className="text-primary font-medium">Generate</span>.</p>
        )}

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

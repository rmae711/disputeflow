"use client";

import { useState } from "react";

// Mandatory-human-review gate + copy. Submission stays disabled until the agent
// confirms they've read the draft — the generator never auto-submits.
export function ResponseActions({
  text,
  caseRef,
  pdfHref,
  hasGaps,
}: {
  text: string;
  caseRef: string;
  pdfHref: string;
  hasGaps: boolean;
}) {
  const [reviewed, setReviewed] = useState(false);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mt-3 space-y-3">
      <label className="flex items-center gap-2 text-sm text-slate-300">
        <input
          type="checkbox"
          checked={reviewed}
          onChange={(e) => setReviewed(e.target.checked)}
          className="h-4 w-4 accent-gold"
        />
        I have reviewed this draft against the case
        {hasGaps ? " and accept the flagged evidence gaps" : ""}.
      </label>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={copy}
          className="rounded-md border border-line bg-panel px-3 py-1.5 text-sm text-slate-200 hover:border-gold/50"
        >
          {copied ? "Copied ✓" : "Copy response"}
        </button>
        <a
          href={pdfHref}
          target="_blank"
          rel="noreferrer"
          className="rounded-md border border-line bg-panel px-3 py-1.5 text-sm text-slate-200 hover:border-gold/50"
        >
          Download evidence PDF
        </a>
        <button
          disabled={!reviewed}
          className={`rounded-md px-3 py-1.5 text-sm font-medium ${
            reviewed
              ? "bg-gold text-ink hover:bg-goldbright"
              : "cursor-not-allowed bg-slate-700/40 text-slate-500"
          }`}
          title={
            reviewed
              ? `Mark ${caseRef} submitted`
              : "Review the draft before submitting"
          }
        >
          Mark submitted
        </button>
      </div>
      <p className="text-[11px] text-slate-500">
        Draft only — mandatory human review before submission. Submitting tags the
        case &quot;Submitted&quot;; the weekly sync resolves the outcome.
      </p>
    </div>
  );
}

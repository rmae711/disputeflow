"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Manager/assigned-agent tag editor. Toggle presets or add custom tags; persists
// via the set_dispute_tags RPC (authorization enforced server-side).
const PRESETS = [
  "CS error",
  "No tracking",
  "Late delivery",
  "Friendly fraud",
  "Not as described",
  "Duplicate charge",
  "Refund requested",
  "No response",
  "Stuck parcel",
  "High value",
];

export default function TagEditor({ disputeId, initialTags }: { disputeId: string; initialTags: string[] }) {
  const [tags, setTags] = useState<string[]>(initialTags ?? []);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save(next: string[]) {
    const prev = tags;
    setTags(next);
    setBusy(true);
    setErr(null);
    const supabase = createClient();
    const { error } = await supabase.rpc("set_dispute_tags", { p_dispute_id: disputeId, p_tags: next });
    setBusy(false);
    if (error) {
      setErr(error.message);
      setTags(prev); // revert on failure
    }
  }

  function toggle(tag: string) {
    const next = tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag];
    save(next);
  }
  function addCustom() {
    const t = custom.trim();
    if (!t || tags.includes(t)) { setCustom(""); return; }
    save([...tags, t]);
    setCustom("");
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-primary">sell</span>
        <h2 className="font-headline-md text-body-lg font-bold">Tags</h2>
        {busy && <span className="text-[11px] text-on-surface-variant">saving…</span>}
      </div>

      <div className="glass-card inner-stroke rounded-xl p-5 space-y-4">
        {/* Applied tags */}
        <div className="flex flex-wrap gap-2">
          {tags.length === 0 && <span className="text-[12px] text-on-surface-variant/70">No tags yet.</span>}
          {tags.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => toggle(t)}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[12px] font-bold bg-primary/15 text-primary border border-primary/25 hover:bg-primary/25 transition-all active:scale-95"
              title="Remove"
            >
              {t}
              <span className="material-symbols-outlined text-[14px]">close</span>
            </button>
          ))}
        </div>

        {/* Presets */}
        <div className="flex flex-wrap gap-2 pt-1 border-t border-outline-variant">
          {PRESETS.filter((p) => !tags.includes(p)).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => toggle(p)}
              className="px-3 py-1 rounded-full text-[12px] font-semibold bg-surface-container border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-all active:scale-95"
            >
              + {p}
            </button>
          ))}
        </div>

        {/* Custom */}
        <div className="flex items-center gap-2">
          <input
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } }}
            placeholder="Add a custom tag…"
            className="flex-1 bg-surface-container-high border border-outline-variant rounded-lg px-3 py-2 text-on-surface text-body-md focus:outline-none focus:border-primary"
          />
          <button
            type="button"
            onClick={addCustom}
            className="px-4 py-2 rounded-lg font-bold text-[13px] bg-surface-container-high border border-outline-variant text-on-surface hover:bg-surface-container-highest transition-all active:scale-95"
          >
            Add
          </button>
        </div>

        {err && <p className="text-body-md text-error">{err}</p>}
      </div>
    </section>
  );
}

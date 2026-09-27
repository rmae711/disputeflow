"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const TERMINAL = ["submitted", "won", "lost", "refunded", "closed"];

export default function RebuttalPanel({
  disputeId,
  status,
  initialText,
  initialWin,
  initialDraftId,
}: {
  disputeId: string;
  status: string;
  initialText: string;
  initialWin: number | null;
  initialDraftId: string | null;
}) {
  const router = useRouter();
  const [text, setText] = useState(initialText);
  const [win, setWin] = useState<string>(initialWin != null ? String(initialWin) : "");
  const [draftId, setDraftId] = useState<string | null>(initialDraftId);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const terminal = TERMINAL.includes(status);

  async function saveDraft(silent = false): Promise<boolean> {
    setError(null);
    const supabase = createClient();
    const payload = {
      dispute_id: disputeId,
      paste_text: text || null,
      win_probability: win ? Number(win) : null,
      status: "draft",
    };
    let res;
    if (draftId) {
      res = await supabase.from("rebuttal_drafts").update(payload).eq("id", draftId).select("id").maybeSingle();
    } else {
      res = await supabase.from("rebuttal_drafts").insert(payload).select("id").maybeSingle();
    }
    if (res.error) {
      setError(res.error.message);
      return false;
    }
    if (res.data?.id) setDraftId(res.data.id);
    if (!silent) setSavedAt(new Date().toLocaleTimeString());
    return true;
  }

  async function onSaveDraft() {
    setSaving(true);
    await saveDraft();
    setSaving(false);
  }

  async function onSubmit() {
    if (!text.trim()) {
      setError("Write the rebuttal before submitting.");
      setConfirming(false);
      return;
    }
    setSaving(true);
    setError(null);
    const ok = await saveDraft(true);
    if (!ok) {
      setSaving(false);
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.rpc("submit_case", { p_dispute_id: disputeId });
    if (error) {
      setError(error.message);
      setSaving(false);
      setConfirming(false);
      return;
    }
    router.push("/queue");
    router.refresh();
  }

  const inputCls =
    "w-full bg-[#050505] border border-[#222222] rounded-lg p-4 text-on-background text-body-md placeholder:text-on-surface-variant/30";

  if (terminal) {
    return (
      <div className="glass-card inner-stroke rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined fill text-tertiary">task_alt</span>
          <h3 className="font-headline-md text-body-lg font-bold text-on-surface capitalize">Case {status}</h3>
        </div>
        {text ? (
          <div className="bg-[#050505] border border-[#222222] rounded-lg p-4 text-on-surface-variant text-body-md whitespace-pre-wrap leading-relaxed">
            {text}
          </div>
        ) : (
          <p className="text-body-md text-on-surface-variant">No rebuttal was recorded.</p>
        )}
      </div>
    );
  }

  return (
    <div className="glass-card inner-stroke rounded-xl p-6 space-y-5">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-primary">edit_note</span>
        <h3 className="font-headline-md text-body-lg font-bold text-on-surface">Rebuttal</h3>
      </div>

      <div>
        <label className="font-label-mono text-on-surface-variant block mb-2">Argument to the bank</label>
        <textarea
          className={inputCls}
          rows={8}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="State the evidence: access log, ToS acceptance, delivery/usage proof, refund policy disclosure…"
        />
      </div>

      <div className="flex items-end gap-4 flex-wrap">
        <div>
          <label className="font-label-mono text-on-surface-variant block mb-2">Win probability</label>
          <div className="flex items-center gap-2">
            <input
              className="w-24 bg-[#050505] border border-[#222222] rounded-lg px-3 py-2 text-on-background text-body-md"
              type="number"
              min="0"
              max="100"
              value={win}
              onChange={(e) => setWin(e.target.value)}
              placeholder="—"
            />
            <span className="text-on-surface-variant text-body-md">%</span>
          </div>
        </div>
        {savedAt && <p className="text-[12px] text-on-surface-variant/70 pb-2">Draft saved · {savedAt}</p>}
      </div>

      {error && (
        <div className="bg-error/5 border border-error/20 rounded-lg p-3 flex items-center gap-2">
          <span className="material-symbols-outlined text-error text-[18px]">error</span>
          <span className="text-body-md text-error">{error}</span>
        </div>
      )}

      {!confirming ? (
        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={onSaveDraft}
            disabled={saving}
            className="px-5 py-3 rounded-xl border border-outline-variant text-on-surface font-bold active:scale-95 transition-transform disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save draft"}
          </button>
          <button
            onClick={() => setConfirming(true)}
            disabled={saving}
            className="bg-primary hover:bg-primary-container text-on-primary px-6 py-3 rounded-xl font-bold flex items-center gap-2 active:scale-95 transition-transform shadow-[0_0_20px_rgba(78,222,163,0.2)] disabled:opacity-60"
          >
            <span className="material-symbols-outlined">send</span>
            Submit rebuttal
          </button>
        </div>
      ) : (
        <div className="bg-surface-container rounded-xl p-4 space-y-3">
          <p className="text-body-md text-on-surface">
            Submit to the bank? Once submitted, this case <span className="text-error font-medium">cannot be modified</span>.
          </p>
          <div className="flex items-center gap-3">
            <button
              onClick={onSubmit}
              disabled={saving}
              className="bg-primary text-on-primary px-6 py-3 rounded-xl font-bold flex items-center gap-2 active:scale-95 transition-transform disabled:opacity-60"
            >
              <span className="material-symbols-outlined">check</span>
              {saving ? "Submitting…" : "Yes, submit"}
            </button>
            <button
              onClick={() => setConfirming(false)}
              disabled={saving}
              className="px-5 py-3 rounded-xl border border-outline-variant text-on-surface font-bold active:scale-95 transition-transform"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

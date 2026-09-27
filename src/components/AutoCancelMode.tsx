"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Manager control for the auto-cancel mode. shadow = detect + note only (no supplier
// message); live = actually send the cancellation to the supplier; off = disabled.
// Flipping to "live" is gated behind a confirm because it sends outbound messages.
const MODES: { key: "off" | "live"; label: string; tone: string; desc: string }[] = [
  { key: "off", label: "Off", tone: "text-on-surface-variant border-outline-variant", desc: "no detection" },
  { key: "live", label: "Live", tone: "text-primary border-primary/40", desc: "sends supplier cancellations direct" },
];

export default function AutoCancelMode({ current }: { current: string }) {
  const router = useRouter();
  const [mode, setMode] = useState(current);
  const [busy, setBusy] = useState(false);
  const [confirmLive, setConfirmLive] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function apply(next: "off" | "shadow" | "live") {
    if (next === mode) return;
    if (next === "live") { setConfirmLive(true); return; }
    await write(next);
  }
  async function write(next: "off" | "shadow" | "live") {
    setBusy(true); setErr(null); setConfirmLive(false);
    const supabase = createClient();
    const { data, error } = await supabase.rpc("set_auto_cancel_mode", { p_mode: next });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    setMode((data as string) ?? next);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <span className="font-label-mono text-[10px] uppercase tracking-wider text-on-surface-variant">Auto-cancel</span>
        <div className="flex items-center gap-1">
          {MODES.map((m) => (
            <button
              key={m.key}
              type="button"
              disabled={busy}
              onClick={() => apply(m.key)}
              title={m.desc}
              className={`px-3 py-1.5 rounded-lg border text-[12px] font-bold transition-all active:scale-95 disabled:opacity-60 ${
                mode === m.key ? `${m.tone} bg-surface-container-high` : "text-on-surface-variant border-outline-variant hover:bg-surface-container-high"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
      {err && <p className="text-[12px] text-error">{err}</p>}

      {confirmLive && (
        <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4" onClick={() => setConfirmLive(false)}>
          <div className="glass-card inner-stroke rounded-2xl p-6 max-w-md w-full space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">gavel</span>
              <h3 className="text-body-lg font-bold text-on-surface">Go live with auto-cancel?</h3>
            </div>
            <p className="text-body-md text-on-surface-variant">
              From now on, eligible pre-shipment orders on a chargeback / warning / alert will get a
              <span className="text-on-surface font-semibold"> 🛑 cancellation sent to the supplier automatically</span> — no manual step.
              You can switch back to Shadow anytime.
            </p>
            <div className="flex justify-end gap-3 pt-1">
              <button type="button" onClick={() => setConfirmLive(false)} className="px-5 py-2.5 rounded-xl font-bold text-on-surface-variant hover:text-on-surface">Cancel</button>
              <button type="button" onClick={() => write("live")} disabled={busy}
                className="bg-primary hover:bg-primary-container text-on-primary px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 active:scale-95 disabled:opacity-60">
                <span className="material-symbols-outlined text-[18px]">bolt</span>{busy ? "Enabling…" : "Yes, go live"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

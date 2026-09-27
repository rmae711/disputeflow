"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Self-service password change for any signed-in user. Uses Supabase auth
// updateUser — the user types their own new password; it's never sent anywhere else.
export default function ChangePassword() {
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  async function submit() {
    setMsg(null);
    if (pw.length < 8) { setMsg({ tone: "err", text: "Password must be at least 8 characters." }); return; }
    if (pw !== confirm) { setMsg({ tone: "err", text: "Passwords don't match." }); return; }
    setBusy(true);
    const { error } = await createClient().auth.updateUser({ password: pw });
    setBusy(false);
    if (error) { setMsg({ tone: "err", text: error.message }); return; }
    setPw(""); setConfirm("");
    setMsg({ tone: "ok", text: "Password updated." });
  }

  const field = "w-full bg-surface-container-high border border-outline-variant rounded-lg px-3 py-2 text-on-surface text-body-md focus:outline-none focus:border-primary";

  return (
    <section className="glass-card inner-stroke rounded-xl p-6 space-y-4">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-primary">lock</span>
        <div>
          <h3 className="font-headline-md text-body-lg font-bold">Change your password</h3>
          <p className="text-[12px] text-on-surface-variant">Only you can set this — it takes effect immediately.</p>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
        <label className="space-y-1.5">
          <span className="text-[11px] uppercase tracking-wider text-on-surface-variant">New password</span>
          <input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="at least 8 characters" className={field} />
        </label>
        <label className="space-y-1.5">
          <span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Confirm password</span>
          <input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="re-enter" className={field} />
        </label>
      </div>
      <button type="button" onClick={submit} disabled={busy} className="bg-primary hover:bg-primary-container text-on-primary px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 active:scale-95 disabled:opacity-50 w-fit">
        <span className="material-symbols-outlined text-[18px]">{busy ? "hourglass_top" : "save"}</span>
        {busy ? "Updating…" : "Update password"}
      </button>
      {msg && (
        <div className={`rounded-lg p-3 flex items-start gap-2 border ${msg.tone === "ok" ? "bg-primary/5 border-primary/20" : "bg-error/5 border-error/20"} max-w-xl`}>
          <span className={`material-symbols-outlined text-[18px] ${msg.tone === "ok" ? "text-primary" : "text-error"}`}>{msg.tone === "ok" ? "check_circle" : "error"}</span>
          <span className={`text-body-md ${msg.tone === "ok" ? "text-primary" : "text-error"}`}>{msg.text}</span>
        </div>
      )}
    </section>
  );
}

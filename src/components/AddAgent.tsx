"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Store = { slug: string; name: string };

// Mae-only: create a full agent — login + profile + role + assigned stores + pay.
export default function AddAgent({ stores }: { stores: Store[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("agent");
  const [department, setDepartment] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [rateType, setRateType] = useState("daily");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("PHP");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  function toggleStore(slug: string) {
    setPicked((p) => (p.includes(slug) ? p.filter((s) => s !== slug) : [...p, slug]));
  }

  async function submit() {
    setMsg(null);
    if (!name.trim() || !email.trim() || password.length < 8) {
      setMsg({ tone: "err", text: "Name, email and a password of 8+ characters are required." });
      return;
    }
    setBusy(true);
    const { data, error } = await createClient().functions.invoke("admin-create-agent", {
      body: {
        display_name: name.trim(), email: email.trim(), password, role,
        department: department.trim() || null, store_slugs: picked,
        pay: amount ? { rate_type: rateType, amount: Number(amount), currency } : null,
      },
    });
    setBusy(false);
    if (error || data?.ok === false) { setMsg({ tone: "err", text: data?.error || error?.message || "Couldn't create the agent." }); return; }
    setMsg({ tone: "ok", text: `Created ${name} — ${data.stores_linked} store(s) linked${data.pay_added ? " · pay set" : ""}. They can change their password in Settings.` });
    setName(""); setEmail(""); setPassword(""); setDepartment(""); setPicked([]); setAmount("");
    router.refresh();
  }

  const field = "w-full bg-surface-container-high border border-outline-variant rounded-lg px-3 py-2 text-on-surface text-body-md focus:outline-none focus:border-primary";

  return (
    <section className="glass-card inner-stroke rounded-xl p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">person_add</span>
          <div>
            <h3 className="font-headline-md text-body-lg font-bold">Add an agent</h3>
            <p className="text-[12px] text-on-surface-variant">Creates their login, profile, assigned stores and pay rate.</p>
          </div>
        </div>
        <button type="button" onClick={() => setOpen(!open)} className="bg-primary/10 text-primary border border-primary/25 px-4 py-2 rounded-lg font-bold text-[13px] flex items-center gap-1.5 hover:bg-primary/20 transition-all active:scale-95 shrink-0">
          <span className="material-symbols-outlined text-[18px]">{open ? "close" : "add"}</span>{open ? "Cancel" : "New agent"}
        </button>
      </div>

      {open && (
        <div className="space-y-4 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5"><span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Display name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Cruz" className={field} /></label>
            <label className="space-y-1.5"><span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Login email</span>
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="off" placeholder="jane@caseflow.app" className={field} /></label>
            <label className="space-y-1.5"><span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Initial password</span>
              <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="new-password" placeholder="they can change it later" className={field} /></label>
            <label className="space-y-1.5"><span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Role</span>
              <select value={role} onChange={(e) => setRole(e.target.value)} className={field}>
                <option value="agent">Agent</option><option value="manager">Manager</option><option value="cs_manager">CS Manager</option>
              </select></label>
            <label className="space-y-1.5"><span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Department <span className="opacity-60">(optional)</span></span>
              <input value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="Disputes" className={field} /></label>
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Assigned stores</span>
            <div className="flex flex-wrap gap-2">
              {stores.length === 0 && <span className="text-[12px] text-on-surface-variant/70">No stores yet.</span>}
              {stores.map((s) => (
                <button type="button" key={s.slug} onClick={() => toggleStore(s.slug)}
                  className={`px-3 py-1.5 rounded-full text-[12px] font-bold border transition-all ${picked.includes(s.slug) ? "bg-primary/15 text-primary border-primary/40" : "bg-surface-container text-on-surface-variant border-outline-variant hover:text-on-surface"}`}>
                  {s.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="space-y-1.5"><span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Pay type</span>
              <select value={rateType} onChange={(e) => setRateType(e.target.value)} className={field}>
                <option value="daily">Daily (8h + OT)</option><option value="hourly">Hourly</option>
              </select></label>
            <label className="space-y-1.5"><span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Amount</span>
              <input value={amount} onChange={(e) => setAmount(e.target.value)} type="number" min={0} step="0.01" placeholder={rateType === "daily" ? "750" : "3.25"} className={field} /></label>
            <label className="space-y-1.5"><span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Currency</span>
              <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={field}>
                <option value="PHP">PHP ₱</option><option value="USD">USD $</option>
              </select></label>
          </div>

          <button type="button" onClick={submit} disabled={busy} className="bg-primary hover:bg-primary-container text-on-primary px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 active:scale-95 disabled:opacity-50 w-fit">
            <span className="material-symbols-outlined text-[18px]">{busy ? "hourglass_top" : "person_add"}</span>
            {busy ? "Creating…" : "Create agent"}
          </button>
        </div>
      )}

      {msg && (
        <div className={`rounded-lg p-3 flex items-start gap-2 border ${msg.tone === "ok" ? "bg-primary/5 border-primary/20" : "bg-error/5 border-error/20"}`}>
          <span className={`material-symbols-outlined text-[18px] ${msg.tone === "ok" ? "text-primary" : "text-error"}`}>{msg.tone === "ok" ? "check_circle" : "error"}</span>
          <span className={`text-body-md ${msg.tone === "ok" ? "text-primary" : "text-error"}`}>{msg.text}</span>
        </div>
      )}
    </section>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Store = { slug: string; name: string };
type Agent = {
  profile_id: string; user_id: string | null; name: string | null;
  department: string | null; available: boolean | null; status: string | null;
  role: string | null; stores: string[];
  pay: { rate_type: string; amount: number; currency: string } | null;
};

const field = "w-full bg-surface-container-high border border-outline-variant rounded-lg px-3 py-2 text-on-surface text-body-md focus:outline-none focus:border-primary";

function AgentRow({ a, storeOptions }: { a: Agent; storeOptions: Store[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [name, setName] = useState(a.name ?? "");
  const [department, setDepartment] = useState(a.department ?? "");
  const [role, setRole] = useState(a.role ?? "agent");
  const [picked, setPicked] = useState<string[]>(a.stores ?? []);
  const [rateType, setRateType] = useState(a.pay?.rate_type ?? "daily");
  const [amount, setAmount] = useState(a.pay?.amount != null ? String(a.pay.amount) : "");
  const [currency, setCurrency] = useState(a.pay?.currency ?? "PHP");
  const inactive = a.status === "inactive";

  async function call(body: Record<string, unknown>) {
    setBusy(true); setMsg(null);
    const { data, error } = await createClient().functions.invoke("admin-update-agent", { body: { profile_id: a.profile_id, ...body } });
    setBusy(false);
    if (error || data?.ok === false) { setMsg(data?.error || error?.message || "Failed."); return false; }
    router.refresh();
    return true;
  }
  async function save() {
    const ok = await call({ action: "save", display_name: name.trim(), department: department.trim() || null, role, store_slugs: picked, pay: amount ? { rate_type: rateType, amount: Number(amount), currency } : null });
    if (ok) setOpen(false);
  }

  return (
    <div className={`rounded-xl border p-4 ${inactive ? "border-outline-variant bg-surface-container/30 opacity-70" : "border-outline-variant bg-surface-container/50"}`}>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <span className={`w-2 h-2 rounded-full ${inactive ? "bg-on-surface-variant/40" : a.available ? "bg-primary" : "bg-error"}`} />
          <div>
            <p className="font-semibold text-on-surface">{a.name || "—"} {inactive && <span className="text-[10px] uppercase px-1.5 py-0.5 rounded border border-outline-variant text-on-surface-variant ml-1">inactive</span>}</p>
            <p className="text-[12px] text-on-surface-variant">
              {a.role ?? "—"}{a.department ? ` · ${a.department}` : ""}{a.pay ? ` · ${a.pay.currency === "PHP" ? "₱" : "$"}${a.pay.amount}/${a.pay.rate_type === "daily" ? "day" : "hr"}` : ""}
              {a.stores.length ? ` · ${a.stores.length} store${a.stores.length === 1 ? "" : "s"}` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setOpen(!open)} className="text-[13px] font-bold text-primary hover:underline px-2">{open ? "Close" : "Edit"}</button>
          {inactive ? (
            <button type="button" onClick={() => call({ action: "reactivate" })} disabled={busy} className="text-[13px] font-bold text-primary border border-primary/25 bg-primary/10 px-3 py-1.5 rounded-lg hover:bg-primary/20 disabled:opacity-50">Reactivate</button>
          ) : (
            <button type="button" onClick={() => { if (confirm(`Deactivate ${a.name}? They'll be logged out, get no new cases, and their open cases return to the pool.`)) call({ action: "deactivate" }); }} disabled={busy} className="text-[13px] font-bold text-error border border-error/25 bg-error/10 px-3 py-1.5 rounded-lg hover:bg-error/20 disabled:opacity-50">Deactivate</button>
          )}
        </div>
      </div>

      {open && (
        <div className="space-y-3 pt-4 mt-3 border-t border-outline-variant">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1"><span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Name</span><input value={name} onChange={(e) => setName(e.target.value)} className={field} /></label>
            <label className="space-y-1"><span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Department</span><input value={department} onChange={(e) => setDepartment(e.target.value)} className={field} /></label>
            <label className="space-y-1"><span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Role</span>
              <select value={role} onChange={(e) => setRole(e.target.value)} className={field}><option value="agent">Agent</option><option value="manager">Manager</option><option value="cs_manager">CS Manager</option></select></label>
          </div>
          <div className="space-y-1">
            <span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Assigned stores</span>
            <div className="flex flex-wrap gap-2">
              {storeOptions.map((s) => (
                <button type="button" key={s.slug} onClick={() => setPicked((p) => p.includes(s.slug) ? p.filter((x) => x !== s.slug) : [...p, s.slug])}
                  className={`px-3 py-1.5 rounded-full text-[12px] font-bold border ${picked.includes(s.slug) ? "bg-primary/15 text-primary border-primary/40" : "bg-surface-container text-on-surface-variant border-outline-variant hover:text-on-surface"}`}>{s.name}</button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1"><span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Pay type</span>
              <select value={rateType} onChange={(e) => setRateType(e.target.value)} className={field}><option value="daily">Daily (8h + OT)</option><option value="hourly">Hourly</option></select></label>
            <label className="space-y-1"><span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Amount</span><input value={amount} onChange={(e) => setAmount(e.target.value)} type="number" min={0} step="0.01" className={field} /></label>
            <label className="space-y-1"><span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Currency</span>
              <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={field}><option value="PHP">PHP ₱</option><option value="USD">USD $</option></select></label>
          </div>
          <button type="button" onClick={save} disabled={busy} className="bg-primary hover:bg-primary-container text-on-primary px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 active:scale-95 disabled:opacity-50 w-fit">
            <span className="material-symbols-outlined text-[18px]">save</span>{busy ? "Saving…" : "Save changes"}
          </button>
        </div>
      )}
      {msg && <p className="text-[12px] text-error pt-2">{msg}</p>}
    </div>
  );
}

export default function ManageAgents({ agents, storeOptions }: { agents: Agent[]; storeOptions: Store[] }) {
  return (
    <section className="glass-card inner-stroke rounded-xl p-6 space-y-4">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-primary">manage_accounts</span>
        <div>
          <h3 className="font-headline-md text-body-lg font-bold">Manage agents <span className="text-on-surface-variant font-normal">({agents.length})</span></h3>
          <p className="text-[12px] text-on-surface-variant">Edit role, stores, and pay, or deactivate someone who&apos;s left.</p>
        </div>
      </div>
      <div className="space-y-2.5">
        {agents.length === 0 ? <p className="text-body-md text-on-surface-variant">No agents yet.</p> :
          agents.map((a) => <AgentRow key={a.profile_id} a={a} storeOptions={storeOptions} />)}
      </div>
    </section>
  );
}

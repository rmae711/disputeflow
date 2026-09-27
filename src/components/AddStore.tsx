"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Manager form: connect a new (or reconnect an existing) store. Validates the
// Shopify token, provisions the store + credentials in supply-console, schedules
// its sync cron, and creates the CaseFlow routing record — all via add-store.
export default function AddStore() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [token, setToken] = useState("");
  const [ppKey, setPpKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  async function submit() {
    if (!name.trim() || !domain.trim() || !token.trim()) {
      setMsg({ tone: "err", text: "Name, Shopify domain and access token are required." });
      return;
    }
    setBusy(true);
    setMsg(null);
    const supabase = createClient();
    const { data, error } = await supabase.functions.invoke("add-store", {
      body: { name: name.trim(), shopify_domain: domain.trim(), shopify_access_token: token.trim(), parcelpanel_api_key: ppKey.trim() || null },
    });
    setBusy(false);
    if (error || data?.ok === false) {
      setMsg({ tone: "err", text: data?.error || error?.message || "Couldn't connect that store." });
      return;
    }
    setMsg({
      tone: "ok",
      text: `${data.reconnected ? "Reconnected" : "Connected"} ${data.shop_name || name} (${data.currency || "—"}). ${data.sync_minute != null ? `Syncing hourly at :${String(data.sync_minute).padStart(2, "0")}.` : "Sync scheduled."} Initial order pull started.`,
    });
    setName(""); setDomain(""); setToken(""); setPpKey("");
    router.refresh();
  }

  const field = "w-full bg-surface-container-high border border-outline-variant rounded-lg px-3 py-2 text-on-surface text-body-md focus:outline-none focus:border-primary";

  return (
    <section className="glass-card inner-stroke rounded-xl p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-headline-md text-body-lg font-bold">Connect a store</h3>
          <p className="text-[12px] text-on-surface-variant">Add a new Shopify store, or reconnect one with a new token. Orders sync and disputes match automatically.</p>
        </div>
        <button type="button" onClick={() => setOpen(!open)} className="bg-primary/10 text-primary border border-primary/25 px-4 py-2 rounded-lg font-bold text-[13px] flex items-center gap-1.5 hover:bg-primary/20 transition-all active:scale-95 shrink-0">
          <span className="material-symbols-outlined text-[18px]">{open ? "close" : "add_business"}</span>
          {open ? "Cancel" : "Add store"}
        </button>
      </div>

      {open && (
        <div className="space-y-4 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5">
              <span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Store name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Blake & Weston" className={field} />
            </label>
            <label className="space-y-1.5">
              <span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Shopify domain</span>
              <input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="your-store.myshopify.com" className={field} />
            </label>
            <label className="space-y-1.5">
              <span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Admin API access token</span>
              <input value={token} onChange={(e) => setToken(e.target.value)} type="password" autoComplete="off" placeholder="shpat_…" className={field} />
            </label>
            <label className="space-y-1.5">
              <span className="text-[11px] uppercase tracking-wider text-on-surface-variant">ParcelPanel API key <span className="opacity-60">(optional)</span></span>
              <input value={ppKey} onChange={(e) => setPpKey(e.target.value)} type="password" autoComplete="off" placeholder="for live tracking" className={field} />
            </label>
          </div>

          <div className="rounded-lg bg-surface-container/60 border border-outline-variant p-3 flex items-start gap-2">
            <span className="material-symbols-outlined text-[18px] text-on-surface-variant mt-0.5">info</span>
            <p className="text-[12px] text-on-surface-variant">
              The token must come from a Shopify <span className="text-on-surface font-semibold">custom app</span> with scopes
              <span className="text-on-surface font-semibold"> read_orders</span>, <span className="text-on-surface font-semibold">read_all_orders</span>,
              <span className="text-on-surface font-semibold"> read_products</span>, <span className="text-on-surface font-semibold">read_fulfillments</span>.
              We validate it against Shopify before saving.
            </p>
          </div>

          <button type="button" onClick={submit} disabled={busy} className="bg-primary hover:bg-primary-container text-on-primary px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 active:scale-95 disabled:opacity-50 w-fit">
            <span className="material-symbols-outlined text-[18px]">{busy ? "hourglass_top" : "link"}</span>
            {busy ? "Validating & connecting…" : "Validate & connect"}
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

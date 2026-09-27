"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Store = { slug: string; name: string };

export default function AddCaseForm({ stores }: { stores: Store[] }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    store_slug: stores[0]?.slug ?? "",
    order_id: "",
    customer_name: "",
    customer_email: "",
    claim_amount: "",
    reason_code: "",
    title: "",
    response_deadline: "",
  });

  function set<K extends keyof typeof form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!form.store_slug) {
      setError("Pick a store.");
      return;
    }
    setSaving(true);
    const supabase = createClient();
    const { data, error } = await supabase.rpc("add_manual_case", {
      p_store_slug: form.store_slug,
      p_order_id: form.order_id.trim() || null,
      p_customer_name: form.customer_name.trim() || null,
      p_customer_email: form.customer_email.trim() || null,
      p_claim_amount: form.claim_amount ? Number(form.claim_amount) : null,
      p_reason_code: form.reason_code.trim() || null,
      p_title: form.title.trim() || null,
      p_response_deadline: form.response_deadline ? new Date(form.response_deadline).toISOString() : null,
    });
    if (error) {
      setError(
        error.message.includes("duplicate") || error.message.includes("unique")
          ? "A case with that Order ID already exists."
          : error.message,
      );
      setSaving(false);
      return;
    }
    router.push(`/disputes/${data}`);
    router.refresh();
  }

  const inputCls =
    "w-full bg-[#050505] border border-[#222222] rounded-lg px-4 py-3 text-on-background text-body-md placeholder:text-on-surface-variant/30";
  const labelCls = "font-label-mono text-on-surface-variant block mb-2";

  return (
    <form onSubmit={onSubmit} className="glass-card inner-stroke rounded-xl p-6 space-y-5 max-w-2xl">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="sm:col-span-2">
          <label className={labelCls}>Store</label>
          <select className={inputCls} value={form.store_slug} onChange={(e) => set("store_slug", e.target.value)}>
            {stores.map((s) => (
              <option key={s.slug} value={s.slug} className="bg-surface-container">
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>Order ID (Whop pay_…)</label>
          <input className={inputCls} value={form.order_id} onChange={(e) => set("order_id", e.target.value)} placeholder="pay_XXXXXXXX" />
        </div>
        <div>
          <label className={labelCls}>Claim amount (USD)</label>
          <input className={inputCls} type="number" step="0.01" min="0" value={form.claim_amount} onChange={(e) => set("claim_amount", e.target.value)} placeholder="59.95" />
        </div>
        <div>
          <label className={labelCls}>Customer name</label>
          <input className={inputCls} value={form.customer_name} onChange={(e) => set("customer_name", e.target.value)} placeholder="Jane Doe" />
        </div>
        <div>
          <label className={labelCls}>Customer email</label>
          <input className={inputCls} type="email" value={form.customer_email} onChange={(e) => set("customer_email", e.target.value)} placeholder="jane@example.com" />
        </div>
        <div>
          <label className={labelCls}>Reason code</label>
          <input className={inputCls} value={form.reason_code} onChange={(e) => set("reason_code", e.target.value)} placeholder="Not as described" />
        </div>
        <div>
          <label className={labelCls}>Response deadline</label>
          <input className={inputCls} type="datetime-local" value={form.response_deadline} onChange={(e) => set("response_deadline", e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className={labelCls}>Title / notes</label>
          <input className={inputCls} value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Short description of the case" />
        </div>
      </div>

      {error && (
        <div className="bg-error/5 border border-error/20 rounded-lg p-3 flex items-center gap-2">
          <span className="material-symbols-outlined text-error text-[18px]">error</span>
          <span className="text-body-md text-error">{error}</span>
        </div>
      )}

      <div className="flex items-center gap-3 pt-1">
        <button
          type="submit"
          disabled={saving}
          className="bg-primary hover:bg-primary-container text-on-primary px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95 shadow-[0_0_20px_rgba(78,222,163,0.2)] disabled:opacity-60"
        >
          <span className="material-symbols-outlined">add_circle</span>
          {saving ? "Adding…" : "Add case to my queue"}
        </button>
        <p className="text-[12px] text-on-surface-variant/70">
          The case is assigned to you as <span className="text-on-surface-variant">needs response</span>.
        </p>
      </div>
    </form>
  );
}

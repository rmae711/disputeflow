"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Store = {
  id: string;
  slug: string;
  name: string;
  active: boolean;
  processors: string[] | null;
  carrier_intl: string | null;
  carrier_lastmile: string | null;
  language: string | null;
  shopify_url: string | null;
  primary_color: string | null;
};

const EMPTY = {
  slug: "",
  name: "",
  active: true,
  carrier_intl: "",
  carrier_lastmile: "",
  language: "EN",
  shopify_url: "",
  primary_color: "",
};

export default function StoreAdmin({ stores }: { stores: Store[] }) {
  const router = useRouter();
  const [form, setForm] = useState({ ...EMPTY });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  function edit(s: Store) {
    setEditingId(s.id);
    setError(null);
    setForm({
      slug: s.slug,
      name: s.name,
      active: s.active,
      carrier_intl: s.carrier_intl ?? "",
      carrier_lastmile: s.carrier_lastmile ?? "",
      language: s.language ?? "EN",
      shopify_url: s.shopify_url ?? "",
      primary_color: s.primary_color ?? "",
    });
  }

  function reset() {
    setEditingId(null);
    setForm({ ...EMPTY });
    setError(null);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!form.slug.trim() || !form.name.trim()) {
      setError("Slug and name are required.");
      return;
    }
    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase.rpc("upsert_store", {
      p_slug: form.slug.trim(),
      p_name: form.name.trim(),
      p_active: form.active,
      p_carrier_intl: form.carrier_intl.trim() || null,
      p_carrier_lastmile: form.carrier_lastmile.trim() || null,
      p_language: form.language.trim() || "EN",
      p_shopify_url: form.shopify_url.trim() || null,
      p_primary_color: form.primary_color.trim() || null,
    });
    if (error) {
      setError(error.message);
      setSaving(false);
      return;
    }
    setSaving(false);
    reset();
    router.refresh();
  }

  const inputCls =
    "w-full bg-[#050505] border border-[#222222] rounded-lg px-4 py-3 text-on-background text-body-md placeholder:text-on-surface-variant/30";
  const labelCls = "font-label-mono text-on-surface-variant block mb-2";

  return (
    <div className="space-y-6">
      {/* Existing stores */}
      <div className="glass-card inner-stroke rounded-xl divide-y divide-outline-variant">
        {stores.length === 0 && (
          <p className="p-6 text-body-md text-on-surface-variant">No stores yet.</p>
        )}
        {stores.map((s) => (
          <button
            key={s.id}
            onClick={() => edit(s)}
            className="w-full flex items-center justify-between gap-3 p-4 text-left hover:bg-surface-container-high/60 transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: s.active ? "#4EDEA3" : "#555" }}
              />
              <span className="min-w-0">
                <span className="text-on-surface font-semibold block truncate">{s.name}</span>
                <span className="text-[12px] font-label-mono text-on-surface-variant">
                  {s.slug}
                  {s.carrier_intl ? ` · ${s.carrier_intl}` : ""}
                  {s.carrier_lastmile ? ` / ${s.carrier_lastmile}` : ""}
                </span>
              </span>
            </span>
            <span className="material-symbols-outlined text-on-surface-variant/60 text-[18px]">edit</span>
          </button>
        ))}
      </div>

      {/* Add / edit form */}
      <form onSubmit={onSubmit} className="glass-card inner-stroke rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-body-lg font-bold text-on-surface">
            {editingId ? "Edit store" : "Add a store"}
          </h3>
          {editingId && (
            <button type="button" onClick={reset} className="text-[12px] text-on-surface-variant hover:text-on-surface">
              Cancel edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className={labelCls}>Name</label>
            <input className={inputCls} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Harper & Wells" />
          </div>
          <div>
            <label className={labelCls}>Slug {editingId && <span className="text-on-surface-variant/50">(fixed)</span>}</label>
            <input
              className={`${inputCls} ${editingId ? "opacity-60" : ""}`}
              value={form.slug}
              onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
              placeholder="harper-wells"
              readOnly={!!editingId}
            />
          </div>
          <div>
            <label className={labelCls}>Intl carrier</label>
            <input className={inputCls} value={form.carrier_intl} onChange={(e) => set("carrier_intl", e.target.value)} placeholder="YunExpress" />
          </div>
          <div>
            <label className={labelCls}>Last-mile carrier</label>
            <input className={inputCls} value={form.carrier_lastmile} onChange={(e) => set("carrier_lastmile", e.target.value)} placeholder="SPX" />
          </div>
          <div>
            <label className={labelCls}>Language</label>
            <input className={inputCls} value={form.language} onChange={(e) => set("language", e.target.value.toUpperCase())} placeholder="EN" />
          </div>
          <div>
            <label className={labelCls}>Shopify URL</label>
            <input className={inputCls} value={form.shopify_url} onChange={(e) => set("shopify_url", e.target.value)} placeholder="https://…" />
          </div>
          <div className="sm:col-span-2 flex items-center gap-3">
            <input id="active" type="checkbox" checked={form.active} onChange={(e) => set("active", e.target.checked)} className="w-4 h-4 accent-primary" />
            <label htmlFor="active" className="text-body-md text-on-surface-variant">Active</label>
          </div>
        </div>

        {error && (
          <div className="bg-error/5 border border-error/20 rounded-lg p-3 flex items-center gap-2">
            <span className="material-symbols-outlined text-error text-[18px]">error</span>
            <span className="text-body-md text-error">{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="bg-primary hover:bg-primary-container text-on-primary px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95 shadow-[0_0_20px_rgba(78,222,163,0.2)] disabled:opacity-60"
        >
          <span className="material-symbols-outlined">{editingId ? "save" : "add_circle"}</span>
          {saving ? "Saving…" : editingId ? "Save changes" : "Add store"}
        </button>
      </form>
    </div>
  );
}

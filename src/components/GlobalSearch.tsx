"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Hit = {
  id: string; order_number: string | null; order_id: string | null;
  customer_name: string | null; customer_email: string | null;
  status: string | null; claim_amount: number | null;
};

// Global case search in the top bar (all users). Searches order number, customer
// name/email, and Whop id. Row-level security scopes results — agents only see
// their assigned cases, managers see all.
export default function GlobalSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setHits([]); setBusy(false); return; }
    setBusy(true);
    const t = setTimeout(async () => {
      const clean = term.replace(/[%,()]/g, " ");
      const { data } = await createClient()
        .from("disputes")
        .select("id, order_number, order_id, customer_name, customer_email, status, claim_amount")
        .or(`order_number.ilike.%${clean}%,customer_email.ilike.%${clean}%,customer_name.ilike.%${clean}%,order_id.ilike.%${clean}%`)
        .limit(8);
      setHits(data ?? []);
      setBusy(false);
      setOpen(true);
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    function onDown(e: MouseEvent) { if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false); }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  function go(id: string) { setOpen(false); setQ(""); setHits([]); router.push(`/disputes/${id}`); }

  return (
    <div ref={boxRef} className="relative">
      <div className="flex items-center gap-2 bg-surface-container border border-outline-variant rounded-lg px-3 h-9 focus-within:border-primary transition-colors">
        <span className="material-symbols-outlined text-[18px] text-on-surface-variant">search</span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => q.trim().length >= 2 && setOpen(true)}
          onKeyDown={(e) => { if (e.key === "Enter" && hits[0]) go(hits[0].id); if (e.key === "Escape") setOpen(false); }}
          placeholder="Search order #, name, email…"
          className="bg-transparent text-on-surface text-body-md placeholder:text-on-surface-variant/60 focus:outline-none w-36 sm:w-56"
        />
      </div>
      {open && q.trim().length >= 2 && (
        <div className="absolute top-11 left-0 w-[24rem] max-w-[85vw] bg-surface-container-high border border-outline-variant rounded-xl shadow-2xl overflow-hidden z-50">
          {busy && hits.length === 0 ? (
            <p className="px-4 py-3 text-[13px] text-on-surface-variant">Searching…</p>
          ) : hits.length === 0 ? (
            <p className="px-4 py-3 text-[13px] text-on-surface-variant">No matching cases.</p>
          ) : (
            hits.map((h) => (
              <button key={h.id} type="button" onClick={() => go(h.id)}
                className="w-full text-left px-4 py-2.5 hover:bg-surface-container-highest flex items-center justify-between gap-3 border-b border-outline-variant/40 last:border-0 transition-colors">
                <div className="min-w-0">
                  <p className="text-on-surface text-[13px] font-semibold truncate">{h.order_number || h.order_id || h.id.slice(0, 12)}</p>
                  <p className="text-[11px] text-on-surface-variant truncate">{h.customer_name || h.customer_email || "—"}</p>
                </div>
                <span className="font-label-mono text-[10px] uppercase text-on-surface-variant shrink-0">{h.status ?? ""}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

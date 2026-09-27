"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

export type PayRow = {
  name: string;
  rate_type: "daily" | "hourly";
  amount: number;
  currency: string;
  days_worked: number | null;
  net_hours: number | null;
  ot_hours: number | null;
  base_pay: number | null;
  ot_pay: number | null;
  pay: number;
  has_account: boolean;
};

const sym = (c: string) => (c === "PHP" ? "₱" : c === "USD" ? "$" : c + " ");
const money = (c: string, n: number) => `${sym(c)}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Payroll calculator. Daily agents: rate covers 8h/day, hours beyond are OT (lunch
// unpaid, break paid). Hourly agents: net hours × rate. Days/hours are editable so
// Mae can correct or fill in someone with no CaseFlow account (e.g. Anne).
export default function PayrollTable({ rows, from, to }: { rows: PayRow[]; from: string; to: string }) {
  const router = useRouter();
  const [f, setF] = useState(from);
  const [t, setT] = useState(to);
  // per-row editable basis (days for daily, hours for hourly)
  const [edits, setEdits] = useState<Record<string, number>>(() => {
    const m: Record<string, number> = {};
    rows.forEach((r) => (m[r.name] = r.rate_type === "daily" ? r.days_worked ?? 0 : r.net_hours ?? 0));
    return m;
  });

  const computed = useMemo(() => rows.map((r) => {
    const basis = edits[r.name] ?? 0;
    if (r.rate_type === "daily") {
      const base = basis * r.amount;
      const ot = r.ot_pay ?? 0;
      return { ...r, basis, base, ot, total: base + ot };
    }
    const total = basis * r.amount;
    return { ...r, basis, base: total, ot: 0, total };
  }), [rows, edits]);

  const totals = useMemo(() => {
    const m: Record<string, number> = {};
    computed.forEach((r) => { m[r.currency] = (m[r.currency] ?? 0) + r.total; });
    return m;
  }, [computed]);

  function applyRange() { router.push(`/payroll?from=${f}&to=${t}`); }
  const field = "bg-surface-container-high border border-outline-variant rounded-lg px-2.5 py-1.5 text-on-surface text-body-md focus:outline-none focus:border-primary";

  return (
    <div className="space-y-5">
      {/* period */}
      <div className="glass-card inner-stroke rounded-xl p-4 flex flex-wrap items-end gap-3">
        <label className="space-y-1">
          <span className="block text-[11px] uppercase tracking-wider text-on-surface-variant">From</span>
          <input type="date" value={f} onChange={(e) => setF(e.target.value)} className={field} />
        </label>
        <label className="space-y-1">
          <span className="block text-[11px] uppercase tracking-wider text-on-surface-variant">To</span>
          <input type="date" value={t} onChange={(e) => setT(e.target.value)} className={field} />
        </label>
        <button type="button" onClick={applyRange} className="bg-primary/10 text-primary border border-primary/25 px-4 py-2 rounded-lg font-bold text-[13px] hover:bg-primary/20 transition-all active:scale-95">
          Apply period
        </button>
        <span className="text-[12px] text-on-surface-variant ml-auto">Daily rate covers 8h/day · beyond is OT · lunch unpaid · break paid</span>
      </div>

      {/* totals */}
      <div className="flex flex-wrap gap-3">
        {Object.entries(totals).map(([c, v]) => (
          <div key={c} className="glass-card inner-stroke rounded-xl px-5 py-3">
            <p className="text-[11px] uppercase tracking-wider text-on-surface-variant">Total · {c}</p>
            <p className="text-2xl font-bold text-primary leading-tight">{money(c, v)}</p>
          </div>
        ))}
      </div>

      {/* table */}
      <div className="glass-card inner-stroke rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-outline-variant text-[11px] uppercase tracking-wider text-on-surface-variant">
                <th className="px-4 py-3 font-medium">Agent</th>
                <th className="px-4 py-3 font-medium">Rate</th>
                <th className="px-4 py-3 font-medium text-right">Days / Hours</th>
                <th className="px-4 py-3 font-medium text-right">OT hrs</th>
                <th className="px-4 py-3 font-medium text-right">Base</th>
                <th className="px-4 py-3 font-medium text-right">OT pay</th>
                <th className="px-4 py-3 font-medium text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {computed.map((r) => (
                <tr key={r.name} className="border-b border-outline-variant/50 last:border-0">
                  <td className="px-4 py-3">
                    <span className="font-semibold text-on-surface">{r.name}</span>
                    {!r.has_account && <span className="ml-2 text-[10px] uppercase px-1.5 py-0.5 rounded border border-amber-400/30 text-amber-500">manual</span>}
                  </td>
                  <td className="px-4 py-3 text-on-surface-variant text-[13px]">{money(r.currency, r.amount)} / {r.rate_type === "daily" ? "day" : "hr"}</td>
                  <td className="px-4 py-3 text-right">
                    <input
                      type="number" min={0} step={r.rate_type === "daily" ? 1 : 0.25}
                      value={edits[r.name] ?? 0}
                      onChange={(e) => setEdits((m) => ({ ...m, [r.name]: Number(e.target.value) || 0 }))}
                      className={`${field} w-24 text-right`}
                    />
                    <span className="ml-1 text-[11px] text-on-surface-variant">{r.rate_type === "daily" ? "days" : "hrs"}</span>
                  </td>
                  <td className="px-4 py-3 text-right text-on-surface-variant">{r.rate_type === "daily" ? (r.ot_hours ?? 0).toFixed(2) : "—"}</td>
                  <td className="px-4 py-3 text-right text-on-surface-variant">{money(r.currency, r.base)}</td>
                  <td className="px-4 py-3 text-right text-on-surface-variant">{r.rate_type === "daily" ? money(r.currency, r.ot) : "—"}</td>
                  <td className="px-4 py-3 text-right font-bold text-on-surface">{money(r.currency, r.total)}</td>
                </tr>
              ))}
              {computed.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-6 text-center text-on-surface-variant">No pay rates configured.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <p className="text-[11px] text-on-surface-variant/70">
        Hours come from the shift clock (net of unpaid lunch, break included). Edit days/hours to correct or to fill in someone without a CaseFlow account. OT is computed from actual clocked hours beyond 8/day and doesn&apos;t change when you edit days.
      </p>
    </div>
  );
}

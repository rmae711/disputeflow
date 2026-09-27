import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import { money } from "@/lib/format";
import SupplierFollowup from "@/components/SupplierFollowup";

export const dynamic = "force-dynamic";

type Warning = {
  id: string;
  order_number: string | null;
  store: string | null;
  customer: string | null;
  claim_amount: number | null;
  ext_status: string | null;
  tracking_status: string | null;
  pre_shipment: boolean;
  status: string;
};
type Alert = {
  id: string;
  payment_id: string | null;
  dispute_id: string | null;
  case_id: string | null;
  store: string | null;
  customer: string | null;
  amount: number | null;
  currency: string | null;
  alert_type: string | null;
  charge_for_alert: boolean | null;
  card_brand: string | null;
  card_last4: string | null;
  created_at: string | null;
  order_number: string | null;
  order_url: string | null;
  fulfillment: string | null;
  tracking_status: string | null;
  carrier: string | null;
  delivered: boolean | null;
};
type Overview = {
  alerts_today: number;
  alerts_7d: number;
  alerts_30d_count: number;
  alerts_30d_fee: number;
  alerts_30d_fee_usd: number;
  alerts_total: number;
  alerts_escalated: number;
  by_type: { type: string; n: number }[];
  store_breakdown: { store: string; today: number; week: number; month: number; month_fee: number }[];
  warnings_open: number;
  warnings_review: number;
  warnings_preshipment: number;
  warnings: Warning[];
  alerts: Alert[];
};

function Card({ label, value, sub, tone }: { label: string; value: string | number; sub: string; tone?: "error" | "primary" }) {
  const cls = tone === "error" ? "text-error" : tone === "primary" ? "text-primary" : "text-on-surface";
  return (
    <div className="glass-card inner-stroke rounded-xl p-5">
      <p className="font-label-mono text-[10px] uppercase tracking-wider text-on-surface-variant">{label}</p>
      <p className={`text-3xl font-bold mt-1 ${cls}`}>{value}</p>
      <p className="text-[12px] text-on-surface-variant mt-0.5">{sub}</p>
    </div>
  );
}

const warnLabel = (s: string | null) =>
  s === "warning_needs_response" ? "Warning · needs response" : s === "warning_under_review" ? "Warning · under review" : (s ?? "warning");

const TYPE_LABEL: Record<string, string> = { dispute: "Dispute alert", dispute_rdr: "RDR", fraud: "Fraud (TC40/SAFE)" };
const typeChip = (t: string | null) => {
  const k = t ?? "";
  if (k === "fraud") return "bg-error/10 text-error border-error/25";
  if (k === "dispute_rdr") return "bg-[#4cd7f6]/10 text-[#4cd7f6] border-[#4cd7f6]/25";
  return "bg-[#f5b445]/10 text-[#f5b445] border-[#f5b445]/25";
};

function amt(a: number | null, ccy: string | null) {
  if (a == null) return "—";
  return `${ccy && ccy !== "USD" ? ccy + " " : "$"}${money(a)}`;
}

export default async function AlertsWarnings() {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login");
  if (!ctx.isManager) redirect("/queue");
  const { data } = await ctx.supabase.rpc("alerts_warnings_overview");
  const o = (data ?? {}) as Overview;
  const warnings = o.warnings ?? [];
  const alerts = o.alerts ?? [];
  const byType = o.by_type ?? [];
  const stores = o.store_breakdown ?? [];
  const totals = stores.reduce(
    (t, s) => ({ today: t.today + s.today, week: t.week + s.week, month: t.month + s.month, month_fee: t.month_fee + s.month_fee }),
    { today: 0, week: 0, month: 0, month_fee: 0 },
  );

  return (
    <div className="max-w-[1440px] mx-auto space-y-8">
      <section className="space-y-1">
        <p className="font-label-mono text-label-mono text-on-surface-variant uppercase">Pre-chargeback</p>
        <h2 className="font-display-lg text-[40px] leading-none text-on-surface font-bold tracking-tight">Alerts &amp; Warnings</h2>
        <p className="text-body-md text-on-surface-variant">
          Early Dispute Alerts (Visa/Mastercard via Whop RDR &amp; Ethoca) give a heads-up before a formal chargeback — often auto-refunded under the store threshold. Each carries a $29 alert fee. Dispute warnings can still escalate; act on the pre-shipment ones.
        </p>
      </section>

      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <Card label="Alerts · today" value={o.alerts_today ?? 0} sub="Manila day" tone={(o.alerts_today ?? 0) > 0 ? "primary" : undefined} />
        <Card label="Alerts · 7 days" value={o.alerts_7d ?? 0} sub="last 7 days" />
        <Card label="Alerts · 30 days" value={o.alerts_30d_count ?? 0} sub={`${o.alerts_escalated ?? 0} ever escalated`} />
        <Card label="Fee charged · 30d" value={o.alerts_30d_fee ?? 0} sub={`≈ $${money(o.alerts_30d_fee_usd ?? 0)} in $29 fees`} tone={(o.alerts_30d_fee ?? 0) > 0 ? "error" : undefined} />
        <Card label="Alerts · total" value={o.alerts_total ?? 0} sub="all-time captured" />
        <Card label="Warnings · open" value={o.warnings_open ?? 0} sub="need response" tone={(o.warnings_open ?? 0) > 0 ? "error" : undefined} />
      </section>

      {/* Per-store breakdown: today / this week / this month (Manila) */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">store</span>
          <h3 className="font-headline-md text-body-lg font-bold">Alerts by store</h3>
          <span className="text-[12px] text-on-surface-variant">Manila calendar · today / this week / this month</span>
        </div>
        <div className="glass-card inner-stroke rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-body-md">
              <thead>
                <tr className="text-on-surface-variant border-b border-outline-variant">
                  <th className="text-left font-label-mono text-[10px] uppercase tracking-wider px-5 py-3">Store</th>
                  <th className="text-right font-label-mono text-[10px] uppercase tracking-wider px-4 py-3">Today</th>
                  <th className="text-right font-label-mono text-[10px] uppercase tracking-wider px-4 py-3">This week</th>
                  <th className="text-right font-label-mono text-[10px] uppercase tracking-wider px-4 py-3">This month</th>
                  <th className="text-right font-label-mono text-[10px] uppercase tracking-wider px-5 py-3">Fees (mo)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {stores.length === 0 && (
                  <tr><td colSpan={5} className="px-5 py-8 text-center text-on-surface-variant">No alerts this month.</td></tr>
                )}
                {stores.map((s) => (
                  <tr key={s.store} className="hover:bg-surface-container-high/40 transition-colors">
                    <td className="px-5 py-3 text-on-surface truncate">{s.store}</td>
                    <td className={`px-4 py-3 text-right font-bold ${s.today > 0 ? "text-primary" : "text-on-surface-variant"}`}>{s.today}</td>
                    <td className="px-4 py-3 text-right text-on-surface">{s.week}</td>
                    <td className="px-4 py-3 text-right text-on-surface">{s.month}</td>
                    <td className="px-5 py-3 text-right text-on-surface-variant">{s.month_fee > 0 ? `${s.month_fee} · $${money(s.month_fee * 29)}` : "—"}</td>
                  </tr>
                ))}
              </tbody>
              {stores.length > 0 && (
                <tfoot>
                  <tr className="border-t border-outline-variant font-bold">
                    <td className="px-5 py-3 text-on-surface">All stores</td>
                    <td className={`px-4 py-3 text-right ${totals.today > 0 ? "text-primary" : "text-on-surface"}`}>{totals.today}</td>
                    <td className="px-4 py-3 text-right text-on-surface">{totals.week}</td>
                    <td className="px-4 py-3 text-right text-on-surface">{totals.month}</td>
                    <td className="px-5 py-3 text-right text-on-surface">{totals.month_fee > 0 ? `${totals.month_fee} · $${money(totals.month_fee * 29)}` : "—"}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>

        {byType.length > 0 && (
          <div className="glass-card inner-stroke rounded-xl p-5">
            <p className="font-label-mono text-[10px] uppercase tracking-wider text-on-surface-variant mb-3">By alert type · 30d</p>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {byType.map((t) => (
                <div key={t.type} className="flex items-center gap-2">
                  <span className={`font-label-mono text-[11px] uppercase px-2 py-0.5 rounded border ${typeChip(t.type)}`}>{TYPE_LABEL[t.type] ?? t.type}</span>
                  <span className="font-bold text-on-surface">{t.n}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Dispute warnings — actionable */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-error">warning</span>
          <h3 className="font-headline-md text-body-lg font-bold">Dispute warnings</h3>
          <span className="text-[12px] text-on-surface-variant">may become chargebacks</span>
        </div>
        <div className="space-y-2">
          {warnings.length === 0 && (
            <div className="glass-card inner-stroke rounded-xl p-8 text-center text-body-md text-on-surface-variant">No active dispute warnings.</div>
          )}
          {warnings.map((w) => (
            <div key={w.id} className="glass-card inner-stroke rounded-xl p-4 flex flex-col lg:flex-row lg:items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Link href={`/disputes/${w.id}`} className="font-label-mono text-on-background hover:text-primary truncate">{w.order_number ?? w.id.slice(0, 10)}</Link>
                  <span className="font-label-mono text-[10px] uppercase bg-error/10 text-error border border-error/25 px-2 py-0.5 rounded">{warnLabel(w.ext_status)}</span>
                  {w.pre_shipment && (
                    <span className="font-label-mono text-[10px] uppercase bg-[#f5b445]/10 text-[#f5b445] border border-[#f5b445]/25 px-2 py-0.5 rounded">
                      pre-shipment{w.tracking_status ? ` · ${w.tracking_status}` : ""}
                    </span>
                  )}
                  {w.store && <span className="text-[11px] text-on-surface-variant">{w.store}</span>}
                </div>
                <p className="text-[12px] text-on-surface-variant truncate mt-0.5">{w.customer || "—"} · ${money(w.claim_amount)}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {w.pre_shipment ? (
                  <SupplierFollowup disputeId={w.id} kind="cancel" variant="button" orderName={w.order_number} trackingStatus={w.tracking_status} />
                ) : (
                  <Link href={`/disputes/${w.id}`} className="text-[13px] font-bold text-primary hover:underline px-3 py-2">Open case →</Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Early Dispute Alerts — informational */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">bolt</span>
          <h3 className="font-headline-md text-body-lg font-bold">Early Dispute Alerts</h3>
          <span className="text-[12px] text-on-surface-variant">RDR / Ethoca · latest 60</span>
        </div>
        <div className="glass-card inner-stroke rounded-xl divide-y divide-outline-variant">
          {alerts.length === 0 && <div className="p-8 text-center text-body-md text-on-surface-variant">No alerts recorded.</div>}
          {alerts.map((a) => {
            const when = a.created_at ? new Date(a.created_at).toLocaleString("en-US", { timeZone: "Asia/Manila", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
            return (
              <div key={a.id} className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`font-label-mono text-[10px] uppercase px-2 py-0.5 rounded border ${typeChip(a.alert_type)}`}>{TYPE_LABEL[a.alert_type ?? ""] ?? a.alert_type ?? "alert"}</span>
                    {a.charge_for_alert && <span className="font-label-mono text-[10px] uppercase px-2 py-0.5 rounded border border-error/25 bg-error/5 text-error">$29 fee</span>}
                    {a.case_id ? (
                      <Link href={`/disputes/${a.case_id}`} className="font-label-mono text-[11px] text-primary hover:underline inline-flex items-center gap-0.5">
                        <span className="material-symbols-outlined text-[13px]">folder_open</span>open case
                      </Link>
                    ) : a.dispute_id ? (
                      <span className="font-label-mono text-[11px] text-on-surface-variant">escalated · {a.dispute_id.slice(0, 12)}</span>
                    ) : (
                      <span className="font-label-mono text-[11px] text-on-surface-variant">{a.payment_id ?? a.id.slice(0, 12)}</span>
                    )}
                    {a.store && <span className="text-[11px] text-on-surface-variant">{a.store}</span>}
                    {a.order_number && (
                      a.order_url
                        ? <a href={a.order_url} target="_blank" rel="noopener noreferrer" className="font-label-mono text-[11px] text-on-surface hover:text-primary hover:underline inline-flex items-center gap-0.5"><span className="material-symbols-outlined text-[13px]">receipt_long</span>{a.order_number}</a>
                        : <span className="font-label-mono text-[11px] text-on-surface-variant">{a.order_number}</span>
                    )}
                    {a.tracking_status && (
                      <span className={`font-label-mono text-[10px] uppercase px-2 py-0.5 rounded border ${a.delivered ? "bg-primary/10 text-primary border-primary/25" : "bg-[#f5b445]/10 text-[#f5b445] border-[#f5b445]/25"}`}>
                        {a.delivered ? "delivered" : a.tracking_status}{a.carrier ? ` · ${a.carrier}` : ""}
                      </span>
                    )}
                    {!a.tracking_status && a.fulfillment && a.fulfillment !== "fulfilled" && (
                      <span className="font-label-mono text-[10px] uppercase px-2 py-0.5 rounded border border-error/25 bg-error/5 text-error">{a.fulfillment || "unfulfilled"}</span>
                    )}
                  </div>
                  <p className="text-[12px] text-on-surface-variant truncate mt-0.5">{a.customer || "—"}{a.card_brand ? ` · ${a.card_brand}${a.card_last4 ? ` ••${a.card_last4}` : ""}` : ""} · {when}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-bold text-on-surface">{amt(a.amount, a.currency)}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

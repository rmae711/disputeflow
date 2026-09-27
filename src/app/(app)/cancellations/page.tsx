import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import { money } from "@/lib/format";
import AutoCancelMode from "@/components/AutoCancelMode";

export const dynamic = "force-dynamic";

const MAE_EMAILS = ["mae@caseflow.app", "rmae.aica@gmail.com"];

type Row = {
  dispute_id: string; order_number: string | null; store: string | null; customer: string | null;
  reason: string | null; amount: number | null; product: string | null; trigger: string | null;
  mode: string | null; created_at: string;
};
type Trend = {
  headline?: string; themes?: { label: string; why: string }[];
  root_causes?: string[]; funnel_changes?: string[]; cs_sop_changes?: string[];
  generated_at?: string;
};
type Report = {
  window_days: number; total: number; live: number; shadow: number; prev_total: number; amount_saved: number;
  by_trigger: { trigger: string; n: number; amount: number }[];
  by_reason: { reason: string; n: number; amount: number }[];
  by_store: { store: string; n: number; amount: number }[];
  by_product: { product: string; n: number }[];
  rows: Row[];
  trend: string | null;
};

function Card({ label, value, sub, tone }: { label: string; value: string | number; sub?: string; tone?: "primary" | "error" }) {
  const cls = tone === "error" ? "text-error" : tone === "primary" ? "text-primary" : "text-on-surface";
  return (
    <div className="glass-card inner-stroke rounded-xl p-5">
      <p className="font-label-mono text-[10px] uppercase tracking-wider text-on-surface-variant">{label}</p>
      <p className={`text-3xl font-bold mt-1 ${cls}`}>{value}</p>
      {sub && <p className="text-[12px] text-on-surface-variant mt-0.5">{sub}</p>}
    </div>
  );
}
const triggerChip = (t: string | null) =>
  t === "chargeback" ? "bg-error/10 text-error border-error/25"
  : t === "warning" ? "bg-[#f5b445]/10 text-[#f5b445] border-[#f5b445]/25"
  : "bg-[#4cd7f6]/10 text-[#4cd7f6] border-[#4cd7f6]/25";

export default async function CancellationsPage() {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login");
  if (!ctx.isManager) redirect("/queue");
  const isMae = MAE_EMAILS.includes((ctx.email ?? "").toLowerCase());

  // The trend is fetched separately and is readable only by Mae (app_config RLS),
  // so it is never sent to other managers even in the network payload.
  const [{ data: rep }, { data: cfg }, trendRes] = await Promise.all([
    ctx.supabase.rpc("cancellation_report", { p_days: 30 }),
    ctx.supabase.from("app_config").select("value").eq("key", "auto_cancel_mode").maybeSingle(),
    isMae ? ctx.supabase.from("app_config").select("value").eq("key", "cancellation_trend_latest").maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const r = (rep ?? {}) as Report;
  const mode = (cfg?.value as string) ?? "shadow";
  let trend: Trend | null = null;
  try { const tv = (trendRes as { data: { value?: string } | null }).data?.value; trend = tv ? (JSON.parse(tv) as Trend) : null; } catch { trend = null; }
  const rows = r.rows ?? [];
  const delta = (r.total ?? 0) - (r.prev_total ?? 0);

  return (
    <div className="max-w-[1440px] mx-auto space-y-8">
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="font-label-mono text-label-mono text-on-surface-variant uppercase">Pre-shipment loss prevention</p>
          <h2 className="font-display-lg text-[40px] leading-none text-on-surface font-bold tracking-tight">Auto-Cancellations</h2>
          <p className="text-body-md text-on-surface-variant">
            When a chargeback, dispute warning, or early alert lands on an order that hasn&apos;t shipped, we ask the supplier to cancel it — saving the product + shipping on a doomed order. Last 30 days.
          </p>
        </div>
        <div className="glass-card inner-stroke rounded-xl p-4">
          <AutoCancelMode current={mode} />
          <p className="text-[11px] text-on-surface-variant mt-2 max-w-[260px]">
            {mode === "live" ? "Live — cancellations go direct to the supplier automatically."
              : "Off — no detection running."}
          </p>
        </div>
      </section>

      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card label="Cancelled · 30d" value={r.total ?? 0} sub={delta === 0 ? "flat vs prior" : delta > 0 ? `▲ ${delta} vs prior` : `▼ ${Math.abs(delta)} vs prior`} tone="primary" />
        <Card label="$ saved" value={`$${money(r.amount_saved ?? 0)}`} sub="avoided shipments" />
        <Card label="Sent to supplier" value={r.live ?? 0} sub="direct cancellations" />
        <Card label="Triggers" value={(r.by_trigger ?? []).reduce((s, x) => s + x.n, 0)} sub={(r.by_trigger ?? []).map((x) => `${x.trigger} ${x.n}`).join(" · ") || "—"} />
      </section>

      {/* AI trend — Mae only */}
      {isMae && trend && (
        <section className="rounded-xl border border-primary/25 bg-primary/[0.05] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">insights</span>
            <h3 className="font-headline-md text-body-lg font-bold">What the trend is telling us</h3>
            <span className="text-[11px] text-on-surface-variant">AI read of the cancelled cases</span>
          </div>
          {trend.headline && <p className="text-body-lg text-on-surface font-medium">{trend.headline}</p>}
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="font-label-mono text-[10px] uppercase tracking-wider text-primary">Change the refund funnel</p>
              <ul className="space-y-1.5">
                {(trend.funnel_changes ?? []).map((c, i) => (
                  <li key={i} className="flex items-start gap-2 text-body-md text-on-surface"><span className="material-symbols-outlined text-primary text-[18px] mt-0.5">tune</span><span>{c}</span></li>
                ))}
              </ul>
            </div>
            <div className="space-y-2">
              <p className="font-label-mono text-[10px] uppercase tracking-wider text-[#4cd7f6]">Change the CS SOP</p>
              <ul className="space-y-1.5">
                {(trend.cs_sop_changes ?? []).map((c, i) => (
                  <li key={i} className="flex items-start gap-2 text-body-md text-on-surface"><span className="material-symbols-outlined text-[#4cd7f6] text-[18px] mt-0.5">support_agent</span><span>{c}</span></li>
                ))}
              </ul>
            </div>
          </div>
          {trend.generated_at && <p className="text-[11px] text-on-surface-variant">Updated {new Date(trend.generated_at).toLocaleDateString("en-US", { timeZone: "Asia/Manila", month: "short", day: "numeric" })} · refreshes weekly.</p>}
        </section>
      )}

      {/* Breakdowns */}
      <section className="grid md:grid-cols-3 gap-4">
        {[
          { title: "By reason", data: (r.by_reason ?? []).map((x) => ({ label: x.reason, n: x.n })) },
          { title: "By store", data: (r.by_store ?? []).map((x) => ({ label: x.store, n: x.n })) },
          { title: "Most-cancelled products", data: (r.by_product ?? []).map((x) => ({ label: x.product, n: x.n })) },
        ].map((b) => (
          <div key={b.title} className="glass-card inner-stroke rounded-xl p-5">
            <p className="font-label-mono text-[10px] uppercase tracking-wider text-on-surface-variant mb-3">{b.title}</p>
            <div className="space-y-2">
              {b.data.length === 0 && <p className="text-[12px] text-on-surface-variant">—</p>}
              {b.data.slice(0, 8).map((x, i) => (
                <div key={i} className="flex items-center justify-between gap-2">
                  <span className="text-body-md text-on-surface truncate">{x.label}</span>
                  <span className="font-bold text-on-surface shrink-0">{x.n}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* Recent list */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">block</span>
          <h3 className="font-headline-md text-body-lg font-bold">Cancelled orders</h3>
        </div>
        <div className="glass-card inner-stroke rounded-xl divide-y divide-outline-variant">
          {rows.length === 0 && <div className="p-8 text-center text-body-md text-on-surface-variant">No cancellations in this window.</div>}
          {rows.map((c) => {
            const when = new Date(c.created_at).toLocaleString("en-US", { timeZone: "Asia/Manila", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
            return (
              <div key={`${c.dispute_id}-${c.mode}`} className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`font-label-mono text-[10px] uppercase px-2 py-0.5 rounded border ${triggerChip(c.trigger)}`}>{c.trigger}</span>
                    <Link href={`/disputes/${c.dispute_id}`} className="font-label-mono text-on-background hover:text-primary">{c.order_number ?? c.dispute_id.slice(0, 10)}</Link>
                    {c.store && <span className="text-[11px] text-on-surface-variant">{c.store}</span>}
                  </div>
                  <p className="text-[12px] text-on-surface-variant truncate mt-0.5">{c.product || "—"} · {c.customer || "—"}{c.reason ? ` · ${c.reason}` : ""} · {when}</p>
                </div>
                <div className="text-right shrink-0"><p className="font-bold text-on-surface">${money(c.amount)}</p></div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

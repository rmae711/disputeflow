import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import { deadlineLabel, money, textClass, STATUS_META } from "@/lib/format";

export const dynamic = "force-dynamic";

type Product = { product: string; cnt: number; amount: number };
type Case = {
  id: string;
  order_number: string | null;
  store: string | null;
  customer: string | null;
  claim_amount: number | null;
  reason_code: string | null;
  status: string;
  tracking_status: string | null;
  product: string | null;
  response_deadline: string | null;
  created_at: string;
};

function ProductCard({ title, sub, rows }: { title: string; sub: string; rows: Product[] }) {
  const max = Math.max(1, ...rows.map((r) => r.cnt));
  return (
    <div className="glass-card inner-stroke rounded-xl p-5 space-y-4">
      <div>
        <h3 className="font-headline-md text-body-lg font-bold">{title}</h3>
        <p className="text-[12px] text-on-surface-variant">{sub}</p>
      </div>
      {rows.length === 0 ? (
        <p className="text-body-md text-on-surface-variant">No disputes in this window.</p>
      ) : (
        <ol className="space-y-2.5">
          {rows.map((r, i) => (
            <li key={r.product} className="space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-body-md text-on-surface truncate">
                  <span className="text-on-surface-variant/60 font-label-mono mr-1.5">{i + 1}.</span>
                  {r.product}
                </span>
                <span className="font-label-mono text-[12px] text-on-surface shrink-0">
                  {r.cnt} · ${money(r.amount)}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
                <div className="h-full bg-primary/80 rounded-full" style={{ width: `${Math.max(4, (r.cnt / max) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export default async function Unfulfilled() {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login");
  if (!ctx.isManager) redirect("/queue");
  const supabase = ctx.supabase;

  const [dayR, weekR, monthR, casesR] = await Promise.all([
    supabase.rpc("top_disputed_products", { p_period: "day", p_limit: 10 }),
    supabase.rpc("top_disputed_products", { p_period: "week", p_limit: 10 }),
    supabase.rpc("top_disputed_products", { p_period: "month", p_limit: 10 }),
    supabase.rpc("info_unfulfilled_cases", { p_limit: 200 }),
  ]);
  const day = (dayR.data ?? []) as Product[];
  const week = (weekR.data ?? []) as Product[];
  const month = (monthR.data ?? []) as Product[];
  const cases = (casesR.data ?? []) as Case[];

  return (
    <div className="max-w-[1440px] mx-auto space-y-8">
      <section className="space-y-1">
        <p className="font-label-mono text-label-mono text-on-surface-variant uppercase">Pre-shipment risk</p>
        <h2 className="font-display-lg text-[40px] leading-none text-on-surface font-bold tracking-tight">Info Received / Unfulfilled</h2>
        <p className="text-body-md text-on-surface-variant">{cases.length} open case{cases.length === 1 ? "" : "s"} disputed before the parcel shipped — cancel or chase these fast.</p>
      </section>

      {/* Top disputed products */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">trending_up</span>
          <h2 className="font-headline-md text-body-lg font-bold">Top disputed products</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ProductCard title="Today" sub="disputes opened today" rows={day} />
          <ProductCard title="This week" sub="since Monday" rows={week} />
          <ProductCard title="This month" sub="calendar month to date" rows={month} />
        </div>
      </section>

      {/* Info received / unfulfilled case list */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">inventory_2</span>
          <h2 className="font-headline-md text-body-lg font-bold">Open cases — not yet shipped</h2>
        </div>
        <div className="space-y-2">
          {cases.map((c) => {
            const dl = deadlineLabel(c.response_deadline);
            const meta = STATUS_META[c.status];
            return (
              <Link
                key={c.id}
                href={`/disputes/${c.id}`}
                className="glass-card inner-stroke rounded-xl p-4 flex items-center justify-between gap-4 hover:border-outline transition-colors active:scale-[0.995]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-label-mono text-on-background truncate">{c.order_number ?? c.id.slice(0, 10)}</span>
                    <span className="font-label-mono text-[10px] uppercase bg-surface-container-highest text-on-surface-variant px-2 py-0.5 rounded">
                      {meta?.label ?? c.status}
                    </span>
                    {c.tracking_status && (
                      <span className="font-label-mono text-[10px] uppercase text-[#f5b445] bg-[#f5b445]/10 border border-[#f5b445]/25 px-2 py-0.5 rounded">
                        {c.tracking_status}
                      </span>
                    )}
                    {c.store && <span className="text-[11px] text-on-surface-variant">{c.store}</span>}
                  </div>
                  <p className="text-body-md text-on-surface truncate mt-0.5">{c.product ?? "—"}</p>
                  <p className="text-[12px] text-on-surface-variant truncate">
                    {c.customer || "—"} · {c.reason_code || "—"}
                  </p>
                </div>
                <div className="flex items-center gap-6 shrink-0">
                  <div className="text-right">
                    <p className="font-bold text-on-surface">${money(c.claim_amount)}</p>
                    <p className={`font-label-mono text-[11px] ${textClass[dl.tone]}`}>{dl.text}</p>
                  </div>
                  <span className="material-symbols-outlined text-on-surface-variant">chevron_right</span>
                </div>
              </Link>
            );
          })}
          {cases.length === 0 && (
            <div className="glass-card inner-stroke rounded-xl p-10 text-center space-y-2">
              <span className="material-symbols-outlined text-on-surface-variant text-[32px]">check_circle</span>
              <p className="text-body-lg text-on-surface">Nothing pre-shipment right now</p>
              <p className="text-body-md text-on-surface-variant">Open disputes whose parcel is still Info-received or unfulfilled will surface here.</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

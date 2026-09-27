import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

type StoreWR = { store: string; won: number; lost: number; resolved: number; win_rate: number | null };
type Reason = { reason: string; count: number; win_rate: number | null };
type Vol = { month: string; received: number; won: number; lost: number };
type Analytics = {
  win_rate_by_store: StoreWR[]; reason_mix: Reason[]; volume_6mo: Vol[];
  alerts_total: number; warnings_open: number; rdr_flagged: number;
};

function Tile({ label, value, sub, tone }: { label: string; value: string | number; sub?: string; tone?: "primary" | "error" }) {
  const cls = tone === "error" ? "text-error" : tone === "primary" ? "text-primary" : "text-on-surface";
  return (
    <div className="glass-card inner-stroke rounded-xl p-5">
      <p className="font-label-mono text-[10px] uppercase tracking-wider text-on-surface-variant">{label}</p>
      <p className={`text-3xl font-bold mt-1 ${cls}`}>{value}</p>
      {sub && <p className="text-[12px] text-on-surface-variant mt-0.5">{sub}</p>}
    </div>
  );
}

const wrColor = (wr: number) => (wr >= 30 ? "bg-primary" : wr >= 10 ? "bg-[#f5b445]" : "bg-error");

export default async function Analytics() {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login");
  if (!ctx.isManager) redirect("/queue");
  const { data } = await ctx.supabase.rpc("analytics_overview");
  const a = (data ?? {}) as Analytics;
  const stores = (a.win_rate_by_store ?? []).filter((s) => s.resolved > 0);
  const reasons = a.reason_mix ?? [];
  const vol = a.volume_6mo ?? [];

  const totWon = stores.reduce((n, s) => n + s.won, 0);
  const totLost = stores.reduce((n, s) => n + s.lost, 0);
  const overallWr = totWon + totLost > 0 ? Math.round((totWon / (totWon + totLost)) * 1000) / 10 : 0;
  const maxVol = Math.max(1, ...vol.map((v) => v.received));
  const maxReason = Math.max(1, ...reasons.map((r) => r.count));

  return (
    <div className="max-w-[1440px] mx-auto space-y-8">
      <section className="space-y-1">
        <p className="font-label-mono text-label-mono text-on-surface-variant uppercase">What drives wins &amp; losses</p>
        <h2 className="font-display-lg text-[40px] leading-none text-on-surface font-bold tracking-tight">Dispute Analytics</h2>
      </section>

      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Tile label="Overall win rate" value={`${overallWr}%`} sub={`${totWon}W · ${totLost}L resolved`} tone="primary" />
        <Tile label="RDR-flagged" value={a.rdr_flagged ?? 0} sub="Visa RDR / alert path" tone={(a.rdr_flagged ?? 0) > 0 ? "error" : undefined} />
        <Tile label="Alerts (auto-refunded)" value={a.alerts_total ?? 0} sub="RDR / Ethoca" />
        <Tile label="Warnings" value={a.warnings_open ?? 0} sub="pre-chargeback" tone={(a.warnings_open ?? 0) > 0 ? "error" : undefined} />
      </section>

      {/* Win rate by store */}
      <section className="glass-card inner-stroke rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">store</span>
          <h3 className="font-headline-md text-body-lg font-bold">Win rate by store</h3>
        </div>
        <div className="space-y-3">
          {stores.length === 0 && <p className="text-body-md text-on-surface-variant">No resolved disputes yet.</p>}
          {stores.map((s) => {
            const wr = s.win_rate ?? 0;
            return (
              <div key={s.store} className="space-y-1">
                <div className="flex justify-between text-body-md">
                  <span className="text-on-surface">{s.store}</span>
                  <span className="text-on-surface-variant"><span className="text-on-surface font-bold">{wr}%</span> · {s.won}W/{s.lost}L</span>
                </div>
                <div className="h-2 rounded-full bg-surface-container-highest overflow-hidden">
                  <div className={`h-full rounded-full ${wrColor(wr)}`} style={{ width: `${Math.max(2, wr)}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Volume trend */}
        <section className="glass-card inner-stroke rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">bar_chart</span>
            <h3 className="font-headline-md text-body-lg font-bold">Volume (6 mo, by deadline)</h3>
          </div>
          {vol.length === 0 ? (
            <p className="text-body-md text-on-surface-variant">No data.</p>
          ) : (
            <div className="flex items-end gap-3 h-44 pt-2">
              {vol.map((v) => (
                <div key={v.month} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                  <span className="text-[12px] font-bold text-on-surface">{v.received}</span>
                  <div className="w-full bg-primary/80 rounded-t" style={{ height: `${Math.max(4, (v.received / maxVol) * 130)}px` }} title={`${v.received} received · ${v.won}W · ${v.lost}L`} />
                  <span className="text-[10px] text-on-surface-variant truncate w-full text-center">{v.month.slice(5)}/{v.month.slice(2, 4)}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Reason mix */}
        <section className="glass-card inner-stroke rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">label</span>
            <h3 className="font-headline-md text-body-lg font-bold">Top reason codes</h3>
          </div>
          <div className="space-y-2.5">
            {reasons.map((r) => (
              <div key={r.reason} className="space-y-1">
                <div className="flex justify-between text-[13px] gap-2">
                  <span className="text-on-surface truncate">{r.reason}</span>
                  <span className="text-on-surface-variant shrink-0">{r.count} · {r.win_rate ?? 0}% win</span>
                </div>
                <div className="h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
                  <div className="h-full bg-secondary/70 rounded-full" style={{ width: `${Math.max(2, (r.count / maxReason) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

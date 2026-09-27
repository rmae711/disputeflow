import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import { fmtDuration } from "@/lib/format";
import AttendanceExport from "@/components/AttendanceExport";

export const dynamic = "force-dynamic";

type Row = {
  agent_id: string; display_name: string | null; work_date: string;
  first_in: string; last_out: string | null; active: boolean;
  gross_seconds: number; net_seconds: number; lunch_seconds: number;
  break_seconds: number; unpaid_break_seconds: number; shifts: number;
};

function manilaDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
const t = (iso: string | null) =>
  iso ? new Date(iso).toLocaleTimeString("en-US", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit" }) : "—";
const dayLabel = (ymd: string) =>
  new Date(ymd + "T00:00:00+08:00").toLocaleDateString("en-US", { timeZone: "Asia/Manila", weekday: "short", month: "short", day: "numeric" });

export default async function Attendance({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login");
  if (!ctx.isManager) redirect("/queue");

  const { from: qFrom, to: qTo } = await searchParams;
  const today = manilaDate(new Date());
  const to = /^\d{4}-\d{2}-\d{2}$/.test(qTo ?? "") ? (qTo as string) : today;
  const defFrom = manilaDate(new Date(Date.now() - 13 * 86_400_000));
  const from = /^\d{4}-\d{2}-\d{2}$/.test(qFrom ?? "") ? (qFrom as string) : defFrom;

  const { data } = await ctx.supabase.rpc("attendance_log", { p_start: from, p_end: to });
  const rows = (data ?? []) as Row[];

  // group by day (rows come ordered by work_date desc, name)
  const byDay = new Map<string, Row[]>();
  for (const r of rows) { const k = r.work_date; if (!byDay.has(k)) byDay.set(k, []); byDay.get(k)!.push(r); }
  const days = [...byDay.keys()];

  // per-agent totals across the window
  const totMap = new Map<string, { name: string; days: number; net: number; brk: number; unpaid: number; lunch: number }>();
  for (const r of rows) {
    const cur = totMap.get(r.agent_id) ?? { name: r.display_name || "Agent", days: 0, net: 0, brk: 0, unpaid: 0, lunch: 0 };
    cur.days += 1; cur.net += Number(r.net_seconds); cur.brk += Number(r.break_seconds);
    cur.unpaid += Number(r.unpaid_break_seconds); cur.lunch += Number(r.lunch_seconds);
    totMap.set(r.agent_id, cur);
  }
  const totals = [...totMap.values()].sort((a, b) => b.net - a.net);

  // 2-week window nav
  const shift = (base: string, deltaDays: number) => manilaDate(new Date(new Date(base + "T00:00:00+08:00").getTime() + deltaDays * 86_400_000));
  const prevTo = shift(from, -1); const prevFrom = shift(prevTo, -13);
  const nextFrom = shift(to, 1); const nextTo = shift(nextFrom, 13);
  const canNext = to < today;

  return (
    <div className="max-w-[1200px] mx-auto space-y-6">
      <section className="flex items-end justify-between flex-wrap gap-3">
        <div className="space-y-1">
          <p className="font-label-mono text-label-mono text-on-surface-variant uppercase">Time clock</p>
          <h2 className="font-display-lg text-[40px] leading-none text-on-surface font-bold tracking-tight">Attendance</h2>
          <p className="text-body-md text-on-surface-variant">Clock-in / clock-out per agent, per day. {dayLabel(from)} – {dayLabel(to)}.</p>
        </div>
        <div className="flex items-center gap-2">
          <AttendanceExport rows={rows} from={from} to={to} />
          <a href={`/attendance?from=${prevFrom}&to=${prevTo}`} className="px-3 py-2 rounded-lg bg-surface-container-high border border-outline-variant text-on-surface hover:bg-surface-container-highest text-[13px] font-bold">← Earlier</a>
          {canNext
            ? <a href={`/attendance?from=${nextFrom}&to=${nextTo}`} className="px-3 py-2 rounded-lg bg-surface-container-high border border-outline-variant text-on-surface hover:bg-surface-container-highest text-[13px] font-bold">Later →</a>
            : <span className="px-3 py-2 rounded-lg border border-outline-variant text-on-surface-variant/40 text-[13px] font-bold">Later →</span>}
        </div>
      </section>

      {/* Per-agent totals for the window */}
      {totals.length > 0 && (
        <section className="glass-card inner-stroke rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-outline-variant bg-surface-container/40">
            <p className="font-headline-md text-body-md font-bold text-on-surface">Totals · {dayLabel(from)} – {dayLabel(to)}</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-body-md min-w-[680px]">
              <thead>
                <tr className="text-on-surface-variant border-b border-outline-variant">
                  <th className="text-left font-label-mono text-[10px] uppercase tracking-wider px-5 py-2.5">Agent</th>
                  <th className="text-right font-label-mono text-[10px] uppercase tracking-wider px-3 py-2.5">Days</th>
                  <th className="text-right font-label-mono text-[10px] uppercase tracking-wider px-3 py-2.5">Total worked (paid)</th>
                  <th className="text-right font-label-mono text-[10px] uppercase tracking-wider px-3 py-2.5">Break</th>
                  <th className="text-right font-label-mono text-[10px] uppercase tracking-wider px-5 py-2.5">Lunch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {totals.map((v) => (
                  <tr key={v.name} className="hover:bg-surface-container-high/40 transition-colors">
                    <td className="px-5 py-3 font-medium text-on-surface">{v.name}</td>
                    <td className="px-3 py-3 text-right text-on-surface">{v.days}</td>
                    <td className="px-3 py-3 text-right font-bold text-primary">{fmtDuration(Math.round(v.net))}</td>
                    <td className={`px-3 py-3 text-right ${v.unpaid > 0 ? "text-error" : "text-on-surface-variant"}`}>
                      {v.brk > 0 ? fmtDuration(Math.round(v.brk)) : "—"}{v.unpaid > 0 && <span className="text-[11px]"> ({fmtDuration(Math.round(v.unpaid))} unpaid)</span>}
                    </td>
                    <td className="px-5 py-3 text-right text-on-surface-variant">{v.lunch > 0 ? fmtDuration(Math.round(v.lunch)) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {days.length === 0 && (
        <div className="glass-card inner-stroke rounded-xl p-10 text-center text-on-surface-variant">No clock-ins in this range.</div>
      )}

      {days.map((day) => {
        const list = byDay.get(day)!;
        return (
          <section key={day} className="glass-card inner-stroke rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b border-outline-variant bg-surface-container/40">
              <p className="font-headline-md text-body-md font-bold text-on-surface">{dayLabel(day)}</p>
              <p className="text-[11px] text-on-surface-variant">{list.length} {list.length === 1 ? "agent" : "agents"}</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-body-md min-w-[680px]">
                <thead>
                  <tr className="text-on-surface-variant border-b border-outline-variant">
                    <th className="text-left font-label-mono text-[10px] uppercase tracking-wider px-5 py-2.5">Agent</th>
                    <th className="text-left font-label-mono text-[10px] uppercase tracking-wider px-3 py-2.5">Clock in</th>
                    <th className="text-left font-label-mono text-[10px] uppercase tracking-wider px-3 py-2.5">Clock out</th>
                    <th className="text-right font-label-mono text-[10px] uppercase tracking-wider px-3 py-2.5">Worked (paid)</th>
                    <th className="text-right font-label-mono text-[10px] uppercase tracking-wider px-3 py-2.5">Break</th>
                    <th className="text-right font-label-mono text-[10px] uppercase tracking-wider px-5 py-2.5">Lunch</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {list.map((r) => {
                    const over = Number(r.unpaid_break_seconds) > 0;
                    return (
                      <tr key={r.agent_id} className="hover:bg-surface-container-high/40 transition-colors">
                        <td className="px-5 py-3 font-medium text-on-surface">
                          <span className="inline-flex items-center gap-2">
                            {r.display_name || "Agent"}
                            {r.active && <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" title="Currently clocked in" />}
                            {over && <span className="font-label-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-error/15 text-error border border-error/30">over-break</span>}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-on-surface">{t(r.first_in)}</td>
                        <td className="px-3 py-3 text-on-surface">{r.active ? <span className="text-primary">in progress</span> : t(r.last_out)}</td>
                        <td className="px-3 py-3 text-right font-bold text-on-surface">{fmtDuration(Math.round(Number(r.net_seconds)))}</td>
                        <td className={`px-3 py-3 text-right ${over ? "text-error" : "text-on-surface-variant"}`}>
                          {Number(r.break_seconds) > 0 ? fmtDuration(Math.round(Number(r.break_seconds))) : "—"}
                          {over && <span className="text-[11px]"> ({fmtDuration(Math.round(Number(r.unpaid_break_seconds)))} unpaid)</span>}
                        </td>
                        <td className="px-5 py-3 text-right text-on-surface-variant">{Number(r.lunch_seconds) > 0 ? fmtDuration(Math.round(Number(r.lunch_seconds))) : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}

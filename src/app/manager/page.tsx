import { getCases, now } from "@/lib/data";
import { managerRollup, performanceStrip, pipeline } from "@/lib/kpi";
import { PageTitle, Pct, StatCard, Section, TargetBadge } from "@/components/ui";

export const dynamic = "force-dynamic";

function PipelineStage({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent?: "won" | "lost";
}) {
  const color =
    accent === "won"
      ? "text-success"
      : accent === "lost"
        ? "text-danger"
        : "text-ice";
  return (
    <div className="flex-1 rounded-lg border border-line bg-panel px-3 py-3 text-center">
      <div className={`font-head text-xl font-semibold ${color}`}>{value}</div>
      <div className="mt-0.5 text-[11px] uppercase tracking-wide text-slate-400">
        {label}
      </div>
    </div>
  );
}

export default function Operations() {
  const cases = getCases();
  const ref = now();
  const strip = performanceStrip(cases, ref);
  const pipe = pipeline(cases);
  const rollup = managerRollup(cases, ref);

  return (
    <div>
      <PageTitle
        title="Operations"
        subtitle="Source of truth for the dispute pipeline. Metrics recompute daily from case rows."
      />

      <Section title="Performance">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <StatCard
            label="Win rate (incl. refunds)"
            value={<Pct value={strip.winRate} />}
            tone={strip.winRate != null && strip.winRate >= 60 ? "good" : "warn"}
          />
          <StatCard
            label="Hard win rate"
            value={<Pct value={strip.hardWinRate} />}
            sub="excl. PayPal absorbed"
          />
          <StatCard
            label="SLA (on-time subs)"
            value={<Pct value={strip.slaRate} />}
            tone={strip.slaRate === 100 ? "good" : "warn"}
          />
          <StatCard
            label="Avg response"
            value={
              strip.avgResponseHrs == null
                ? "—"
                : `${strip.avgResponseHrs.toFixed(0)}h`
            }
          />
          <StatCard
            label="Due in 48h"
            value={strip.dueIn48h}
            tone={strip.dueIn48h > 0 ? "warn" : "good"}
          />
        </div>
        <p className="mt-2 text-xs text-slate-500">
          These read real numbers now that outcomes are captured on cases — the
          strip is no longer stuck at 0.
        </p>
      </Section>

      <Section title="Pipeline">
        <div className="flex flex-wrap gap-2">
          <PipelineStage label="Received" value={pipe.received} />
          <PipelineStage label="Unassigned" value={pipe.unassigned} />
          <PipelineStage label="In work" value={pipe.inWork} />
          <PipelineStage label="Submitted" value={pipe.submitted} />
          <PipelineStage label="Won" value={pipe.won} accent="won" />
          <PipelineStage label="Lost" value={pipe.lost} accent="lost" />
        </div>
      </Section>

      <Section title="Win rate by processor (rolling window)">
        <div className="overflow-hidden rounded-lg border border-line">
          <table className="w-full text-sm">
            <thead className="bg-panel2 text-left text-xs uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-2">Processor</th>
                <th className="px-4 py-2">Window</th>
                <th className="px-4 py-2">Win rate</th>
                <th className="px-4 py-2">Hard</th>
                <th className="px-4 py-2">Decided</th>
                <th className="px-4 py-2">Target</th>
              </tr>
            </thead>
            <tbody>
              {rollup.map((row) => (
                <tr key={row.processor} className="border-t border-line">
                  <td className="px-4 py-2 text-ice">{row.processor}</td>
                  <td className="px-4 py-2 text-slate-400">
                    {row.processor === "PayPal" ? "30 days" : "60 days"}
                  </td>
                  <td className="px-4 py-2 text-gold">
                    <Pct value={row.result.winRate} />
                  </td>
                  <td className="px-4 py-2 text-slate-300">
                    <Pct value={row.result.hardWinRate} />
                  </td>
                  <td className="px-4 py-2 text-slate-300">
                    {row.result.wins} / {row.result.decided}
                  </td>
                  <td className="px-4 py-2">
                    <TargetBadge
                      value={row.result.winRate}
                      target={row.target}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}

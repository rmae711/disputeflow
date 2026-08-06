import { getCases, getProcessorTruth, now } from "@/lib/data";
import { agentAccuracy, agentKpi } from "@/lib/kpi";
import { CURRENT_AGENT } from "@/lib/session";
import { PageTitle, Pct, StatCard, Section, TargetBadge } from "@/components/ui";
import { winRateForProcessor } from "@/lib/winrate";

export const dynamic = "force-dynamic";

export default function MyStats() {
  const cases = getCases();
  const ref = now();
  const kpi = agentKpi(cases, CURRENT_AGENT, ref);
  const accuracy = agentAccuracy(cases, getProcessorTruth(), CURRENT_AGENT, ref);

  // Per-processor breakdown for this agent.
  const mine = cases.filter((c) => c.agent === CURRENT_AGENT);
  const byProcessor = (["PayPal", "Whop", "Shopify"] as const).map((p) => ({
    processor: p,
    target: p === "PayPal" ? 60 : 40,
    result: winRateForProcessor(mine, p, ref),
  }));

  const wr = kpi.winRate;

  return (
    <div>
      <PageTitle
        title="My Stats"
        subtitle={`${CURRENT_AGENT} · KPIs auto-computed from your logged cases — nothing hand-tracked.`}
      />

      <Section title="Win rate (rolling window, anchored on decision date)">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard
            label="Win rate (incl. SOP refunds)"
            value={<Pct value={wr.winRate} />}
            sub={`${wr.wins} wins / ${wr.decided} decided`}
            tone={wr.winRate != null && wr.winRate >= 60 ? "good" : "warn"}
          />
          <StatCard
            label="Hard win rate (excl. absorbed)"
            value={<Pct value={wr.hardWinRate} />}
            sub={`${wr.hardWins} won outright`}
          />
          <StatCard
            label="Submission on-time"
            value={<Pct value={kpi.onTimeRate} />}
            sub={`${kpi.onTime} on time`}
            tone={kpi.onTimeRate === 100 ? "good" : "warn"}
          />
          <StatCard
            label="Cases / active day"
            value={
              kpi.casesPerDay == null ? "—" : kpi.casesPerDay.toFixed(1)
            }
            sub={`${kpi.submissions} submitted`}
          />
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Win rate leads with the refund-inclusive figure (settlements count as
          wins — settling is the strategy); the hard win rate sits beside it as
          dispute effectiveness. Never read one without the other.
        </p>
      </Section>

      <Section title="By processor">
        <div className="overflow-hidden rounded-lg border border-line">
          <table className="w-full text-sm">
            <thead className="bg-panel2 text-left text-xs uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-2">Processor</th>
                <th className="px-4 py-2">Window</th>
                <th className="px-4 py-2">Win rate</th>
                <th className="px-4 py-2">Decided</th>
                <th className="px-4 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {byProcessor.map((row) => (
                <tr key={row.processor} className="border-t border-line">
                  <td className="px-4 py-2 text-ice">{row.processor}</td>
                  <td className="px-4 py-2 text-slate-400">
                    {row.processor === "PayPal" ? "30 days" : "60 days"}
                  </td>
                  <td className="px-4 py-2 text-gold">
                    <Pct value={row.result.winRate} />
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

      <Section title="Log accuracy (vs. processor truth)">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard
            label="Accuracy score"
            value={<Pct value={accuracy.composite} />}
            sub={`${accuracy.matched} matched / ${accuracy.reported} reported`}
            tone={
              accuracy.composite == null
                ? "default"
                : accuracy.composite >= 95
                  ? "good"
                  : accuracy.composite >= 85
                    ? "warn"
                    : "bad"
            }
          />
          <StatCard
            label="Outcome agreement"
            value={<Pct value={accuracy.outcomeAgreement} />}
            tone={
              accuracy.outcomeAgreement != null &&
              accuracy.outcomeAgreement >= 95
                ? "good"
                : "warn"
            }
          />
          <StatCard
            label="Existence"
            value={<Pct value={accuracy.existenceRate} />}
            sub={`${accuracy.phantom} phantom`}
            tone={accuracy.phantom > 0 ? "bad" : "good"}
          />
          <StatCard
            label="Field match"
            value={<Pct value={accuracy.fieldAccuracy} />}
          />
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Accuracy is what makes your self-reported win rate trustworthy — it
          confirms the outcomes you logged match what the processor actually
          decided. Log honestly; the sync checks it.
        </p>
      </Section>

      <Section title="Queue health">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard label="Open" value={kpi.openCount} />
          <StatCard
            label="Overdue"
            value={kpi.overdueCount}
            tone={kpi.overdueCount > 0 ? "bad" : "good"}
          />
          <StatCard label="Submitted (window)" value={kpi.submissions} />
          <StatCard label="On-time subs" value={kpi.onTime} />
        </div>
      </Section>
    </div>
  );
}

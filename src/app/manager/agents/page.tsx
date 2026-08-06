import { getCases, now } from "@/lib/data";
import { agentKpi, agents } from "@/lib/kpi";
import { PageTitle, Pct, Section } from "@/components/ui";

export const dynamic = "force-dynamic";

export default function Agents() {
  const cases = getCases();
  const ref = now();
  const rows = agents(cases).map((a) => agentKpi(cases, a, ref));

  return (
    <div>
      <PageTitle
        title="Agents"
        subtitle="Manager rollup — each agent's KPIs, computed from their logged cases. Replaces the Win Rate Tracker's per-agent tabs."
      />
      <Section title="Agent KPIs">
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full text-sm">
            <thead className="bg-panel2 text-left text-xs uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-2">Agent</th>
                <th className="px-4 py-2">Win rate</th>
                <th className="px-4 py-2">Hard</th>
                <th className="px-4 py-2">Decided</th>
                <th className="px-4 py-2">Submissions</th>
                <th className="px-4 py-2">On-time</th>
                <th className="px-4 py-2">Cases/day</th>
                <th className="px-4 py-2">Open</th>
                <th className="px-4 py-2">Overdue</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.agent} className="border-t border-line hover:bg-panel/50">
                  <td className="px-4 py-2 text-ice">{r.agent}</td>
                  <td className="px-4 py-2 text-gold">
                    <Pct value={r.winRate.winRate} />
                  </td>
                  <td className="px-4 py-2 text-slate-300">
                    <Pct value={r.winRate.hardWinRate} />
                  </td>
                  <td className="px-4 py-2 text-slate-300">
                    {r.winRate.wins}/{r.winRate.decided}
                  </td>
                  <td className="px-4 py-2 text-slate-300">{r.submissions}</td>
                  <td className="px-4 py-2 text-slate-300">
                    <Pct value={r.onTimeRate} />
                  </td>
                  <td className="px-4 py-2 text-slate-300">
                    {r.casesPerDay == null ? "—" : r.casesPerDay.toFixed(1)}
                  </td>
                  <td className="px-4 py-2 text-slate-300">{r.openCount}</td>
                  <td
                    className={`px-4 py-2 ${
                      r.overdueCount ? "text-danger" : "text-slate-300"
                    }`}
                  >
                    {r.overdueCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Cases/day never stands alone — read it beside win rate. Accuracy (how
          closely each agent&apos;s log matches processor truth) becomes its own
          KPI in build phase 2.
        </p>
      </Section>
    </div>
  );
}

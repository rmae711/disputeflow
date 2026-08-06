import { getCases, getProcessorTruth, now } from "@/lib/data";
import {
  reconcile,
  summarize,
  inWindowResults,
  type ReconResult,
} from "@/lib/reconcile";
import { PageTitle, Pct, StatCard, Section } from "@/components/ui";
import { bucketOf } from "@/lib/winrate";

export const dynamic = "force-dynamic";

function bucketTag(label: string, bucket: "Win" | "Loss" | "Excluded") {
  const cls =
    bucket === "Win"
      ? "bg-success/20 text-success"
      : bucket === "Loss"
        ? "bg-danger/20 text-danger"
        : "bg-slate-700/40 text-slate-300";
  return <span className={`rounded px-2 py-0.5 text-xs ${cls}`}>{label}</span>;
}

function DiscrepancyRow({ r }: { r: ReconResult }) {
  if (r.status === "matched" && r.checks) {
    const c = r.agentCase!;
    const p = r.processor!;
    return (
      <tr className="border-t border-line hover:bg-panel/50">
        <td className="px-4 py-2 text-slate-300">{c.agent}</td>
        <td className="px-4 py-2 text-gold">{c.caseRef}</td>
        <td className="px-4 py-2 text-slate-400">{c.customerEmail}</td>
        <td className="px-4 py-2">
          {bucketTag(c.outcome, bucketOf(c.outcome))}
        </td>
        <td className="px-4 py-2">
          {bucketTag(p.outcome, bucketOf(p.outcome))}
        </td>
        <td className="px-4 py-2">
          <span className="rounded bg-danger/20 px-2 py-0.5 text-xs text-danger">
            outcome flip
          </span>
        </td>
      </tr>
    );
  }
  if (r.status === "phantom") {
    const c = r.agentCase!;
    return (
      <tr className="border-t border-line hover:bg-panel/50">
        <td className="px-4 py-2 text-slate-300">{c.agent}</td>
        <td className="px-4 py-2 text-gold">{c.caseRef}</td>
        <td className="px-4 py-2 text-slate-400">{c.customerEmail}</td>
        <td className="px-4 py-2">{bucketTag(c.outcome, bucketOf(c.outcome))}</td>
        <td className="px-4 py-2 text-slate-500">—</td>
        <td className="px-4 py-2">
          <span className="rounded bg-goldbright/20 px-2 py-0.5 text-xs text-goldbright">
            phantom (not in processor)
          </span>
        </td>
      </tr>
    );
  }
  // missing
  const p = r.processor!;
  return (
    <tr className="border-t border-line hover:bg-panel/50">
      <td className="px-4 py-2 text-slate-500">—</td>
      <td className="px-4 py-2 text-gold">{p.caseRef}</td>
      <td className="px-4 py-2 text-slate-400">{p.customerEmail}</td>
      <td className="px-4 py-2 text-slate-500">—</td>
      <td className="px-4 py-2">{bucketTag(p.outcome, bucketOf(p.outcome))}</td>
      <td className="px-4 py-2">
        <span className="rounded bg-goldbright/20 px-2 py-0.5 text-xs text-goldbright">
          coverage gap (not logged)
        </span>
      </td>
    </tr>
  );
}

export default function Reconciliation() {
  const ref = now();
  const truth = getProcessorTruth();
  const results = inWindowResults(reconcile(getCases(), truth), ref);
  const summary = summarize(results, truth.length);

  // Surface only the actionable rows: flips, phantoms, coverage gaps.
  const discrepancies = results.filter(
    (r) =>
      r.status === "missing" ||
      r.status === "phantom" ||
      (r.status === "matched" && !r.checks!.outcomeBucket),
  );

  return (
    <div>
      <PageTitle
        title="Reconciliation"
        subtitle="Weekly processor sync vs. agent-logged cases. Processor data is authoritative for outcomes; the agent log owns handling metadata."
      />

      <Section title="Match summary (in window)">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-6">
          <StatCard label="Agent-reported" value={summary.reportedAgentCases} />
          <StatCard label="Processor records" value={summary.processorRecords} />
          <StatCard
            label="Matched"
            value={summary.matched}
            tone="good"
          />
          <StatCard
            label="Outcome agreement"
            value={<Pct value={summary.outcomeAgreement} />}
            sub={`${summary.outcomeFlips} flips`}
            tone={
              summary.outcomeAgreement != null && summary.outcomeAgreement >= 95
                ? "good"
                : "warn"
            }
          />
          <StatCard
            label="Coverage"
            value={<Pct value={summary.coverage} />}
            sub={`${summary.missing} not logged`}
            tone={
              summary.coverage != null && summary.coverage >= 95
                ? "good"
                : "warn"
            }
          />
          <StatCard
            label="Phantoms"
            value={summary.phantom}
            tone={summary.phantom > 0 ? "bad" : "good"}
          />
        </div>
        <p className="mt-2 text-xs text-slate-500">
          An <span className="text-danger">outcome flip</span> is the trust-critical
          case — the agent logged a win the processor recorded as a loss (or vice
          versa). Flips and phantoms drive the agent accuracy KPI.
        </p>
      </Section>

      <Section title={`Discrepancies (${discrepancies.length})`}>
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full text-sm">
            <thead className="bg-panel2 text-left text-xs uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-2">Agent</th>
                <th className="px-4 py-2">Case ref</th>
                <th className="px-4 py-2">Customer</th>
                <th className="px-4 py-2">Agent outcome</th>
                <th className="px-4 py-2">Processor outcome</th>
                <th className="px-4 py-2">Issue</th>
              </tr>
            </thead>
            <tbody>
              {discrepancies.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    Fully reconciled — no discrepancies in window.
                  </td>
                </tr>
              ) : (
                discrepancies.map((r, i) => <DiscrepancyRow key={i} r={r} />)
              )}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}

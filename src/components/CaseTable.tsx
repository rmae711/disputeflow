import type { DisputeCase } from "@/lib/types";
import { bucketOf } from "@/lib/winrate";

function OutcomeTag({ c }: { c: DisputeCase }) {
  const bucket = bucketOf(c.outcome);
  const cls =
    bucket === "Win"
      ? "bg-success/20 text-success"
      : bucket === "Loss"
        ? "bg-danger/20 text-danger"
        : "bg-slate-700/40 text-slate-300";
  return (
    <span className={`rounded px-2 py-0.5 text-xs ${cls}`}>{c.outcome}</span>
  );
}

const fmtDate = (s: string | null) => (s ? s.slice(0, 10) : "—");

export function CaseTable({
  cases,
  columns = ["ref", "customer", "store", "type", "amount", "outcome", "decision"],
  empty = "No cases.",
}: {
  cases: DisputeCase[];
  columns?: Array<
    | "ref"
    | "customer"
    | "store"
    | "agent"
    | "type"
    | "amount"
    | "outcome"
    | "submitted"
    | "decision"
    | "deadline"
  >;
  empty?: string;
}) {
  if (cases.length === 0)
    return (
      <div className="rounded-lg border border-line bg-panel px-4 py-8 text-center text-sm text-slate-500">
        {empty}
      </div>
    );

  const head: Record<string, string> = {
    ref: "Case ref",
    customer: "Customer",
    store: "Store",
    agent: "Agent",
    type: "Type",
    amount: "Amount",
    outcome: "Outcome",
    submitted: "Submitted",
    decision: "Decision",
    deadline: "Deadline",
  };

  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full text-sm">
        <thead className="bg-panel2 text-left text-xs uppercase tracking-wide text-slate-400">
          <tr>
            {columns.map((col) => (
              <th key={col} className="whitespace-nowrap px-4 py-2">
                {head[col]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cases.map((c) => (
            <tr key={c.id} className="border-t border-line hover:bg-panel/50">
              {columns.map((col) => (
                <td key={col} className="whitespace-nowrap px-4 py-2">
                  {col === "ref" && <span className="text-gold">{c.caseRef}</span>}
                  {col === "customer" && (
                    <span className="text-slate-300">{c.customerEmail}</span>
                  )}
                  {col === "store" && (
                    <span className="text-slate-300">{c.store}</span>
                  )}
                  {col === "agent" && (
                    <span className="text-slate-300">{c.agent}</span>
                  )}
                  {col === "type" && (
                    <span className="text-slate-300">{c.caseType}</span>
                  )}
                  {col === "amount" && (
                    <span className="text-slate-300">€{c.amount}</span>
                  )}
                  {col === "outcome" && <OutcomeTag c={c} />}
                  {col === "submitted" && (
                    <span className="text-slate-400">
                      {fmtDate(c.submittedAt)}
                    </span>
                  )}
                  {col === "decision" && (
                    <span className="text-slate-400">
                      {fmtDate(c.decisionAt)}
                    </span>
                  )}
                  {col === "deadline" && (
                    <span className="text-slate-400">
                      {fmtDate(c.deadline ?? null)}
                    </span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

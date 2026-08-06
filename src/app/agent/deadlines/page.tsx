import { getCases, now } from "@/lib/data";
import { CURRENT_AGENT } from "@/lib/session";
import { CaseTable } from "@/components/CaseTable";
import { PageTitle } from "@/components/ui";

export const dynamic = "force-dynamic";

export default function Deadlines() {
  const ref = now();
  const mine = getCases().filter(
    (c) => c.agent === CURRENT_AGENT && c.deadline && !c.submittedAt,
  );
  const sorted = [...mine].sort(
    (a, b) => new Date(a.deadline!).getTime() - new Date(b.deadline!).getTime(),
  );
  const overdue = sorted.filter((c) => new Date(c.deadline!) < ref);
  const upcoming = sorted.filter((c) => new Date(c.deadline!) >= ref);

  return (
    <div>
      <PageTitle
        title="Deadlines"
        subtitle="Submission Rate KPI target: 100% before deadline. Any miss trips a same-day red flag."
      />
      <h2 className="mb-2 font-head text-sm font-semibold uppercase tracking-wide text-danger">
        Overdue ({overdue.length})
      </h2>
      <div className="mb-6">
        <CaseTable
          cases={overdue}
          columns={["ref", "customer", "store", "type", "deadline"]}
          empty="No overdue cases."
        />
      </div>
      <h2 className="mb-2 font-head text-sm font-semibold uppercase tracking-wide text-slate-300">
        Upcoming ({upcoming.length})
      </h2>
      <CaseTable
        cases={upcoming}
        columns={["ref", "customer", "store", "type", "deadline"]}
        empty="Nothing upcoming."
      />
    </div>
  );
}

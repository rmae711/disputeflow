import { getCases, now } from "@/lib/data";
import { CaseTable } from "@/components/CaseTable";
import { PageTitle } from "@/components/ui";

export const dynamic = "force-dynamic";

export default function Overdue() {
  const ref = now();
  const overdue = getCases()
    .filter((c) => c.deadline && !c.submittedAt && new Date(c.deadline) < ref)
    .sort(
      (a, b) =>
        new Date(a.deadline!).getTime() - new Date(b.deadline!).getTime(),
    );
  return (
    <div>
      <PageTitle
        title="Overdue"
        subtitle="Missed submission deadlines — Submission Rate red trigger fires same-day."
      />
      <CaseTable
        cases={overdue}
        columns={["ref", "customer", "store", "agent", "type", "deadline"]}
        empty="Nothing overdue."
      />
    </div>
  );
}

import { getCases } from "@/lib/data";
import { CaseTable } from "@/components/CaseTable";
import { PageTitle } from "@/components/ui";
import { bucketOf } from "@/lib/winrate";

export const dynamic = "force-dynamic";

export default function Closed() {
  const closed = getCases()
    .filter((c) => c.decisionAt && bucketOf(c.outcome) !== "Excluded")
    .sort(
      (a, b) =>
        new Date(b.decisionAt!).getTime() - new Date(a.decisionAt!).getTime(),
    );
  return (
    <div>
      <PageTitle
        title="Closed"
        subtitle="Cases with a recorded decision (Win / Loss). Feeds the win-rate windows."
      />
      <CaseTable
        cases={closed}
        columns={["ref", "customer", "store", "agent", "type", "amount", "outcome", "decision"]}
        empty="No closed cases."
      />
    </div>
  );
}

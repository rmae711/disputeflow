import { getCases } from "@/lib/data";
import { CURRENT_AGENT } from "@/lib/session";
import { CaseTable } from "@/components/CaseTable";
import { PageTitle } from "@/components/ui";

export const dynamic = "force-dynamic";

export default function Submitted() {
  const mine = getCases().filter(
    (c) => c.agent === CURRENT_AGENT && c.submittedAt,
  );
  const sorted = [...mine].sort(
    (a, b) =>
      new Date(b.submittedAt!).getTime() - new Date(a.submittedAt!).getTime(),
  );
  return (
    <div>
      <PageTitle
        title="My Submitted Cases"
        subtitle="Submitting tags a case 'Submitted' (outcome unknown). The weekly sync resolves it to Win / Loss / Excluded."
      />
      <CaseTable
        cases={sorted}
        columns={[
          "ref",
          "customer",
          "store",
          "type",
          "amount",
          "submitted",
          "outcome",
        ]}
      />
    </div>
  );
}

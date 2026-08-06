import { getCases } from "@/lib/data";
import { CaseTable } from "@/components/CaseTable";
import { PageTitle } from "@/components/ui";

export const dynamic = "force-dynamic";

export default function Open() {
  const open = getCases().filter((c) => c.outcome === "Open");
  return (
    <div>
      <PageTitle title="Open" subtitle={`${open.length} open cases across all agents and processors.`} />
      <CaseTable
        cases={open}
        columns={["ref", "customer", "store", "agent", "type", "amount", "deadline"]}
        empty="No open cases."
      />
    </div>
  );
}

import { getCases, now } from "@/lib/data";
import { CURRENT_AGENT } from "@/lib/session";
import { CaseTable } from "@/components/CaseTable";
import { PageTitle, StatCard } from "@/components/ui";

export const dynamic = "force-dynamic";

export default function MyQueue() {
  const ref = now();
  const mine = getCases().filter((c) => c.agent === CURRENT_AGENT);
  const open = mine.filter((c) => c.outcome === "Open");
  const overdue = open.filter(
    (c) => c.deadline && new Date(c.deadline) < ref && !c.submittedAt,
  );
  const completedToday = mine.filter(
    (c) => c.decisionAt && c.decisionAt.slice(0, 10) === ref.toISOString().slice(0, 10),
  );

  return (
    <div>
      <PageTitle
        title="My Queue"
        subtitle={`${CURRENT_AGENT} · cases you own. Log facts here — KPIs compute automatically.`}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Active" value={open.length} />
        <StatCard
          label="Overdue"
          value={overdue.length}
          tone={overdue.length ? "bad" : "good"}
        />
        <StatCard label="Completed today" value={completedToday.length} />
        <StatCard label="Total assigned" value={mine.length} />
      </div>
      <CaseTable
        cases={open}
        columns={["ref", "customer", "store", "type", "amount", "deadline"]}
        empty="Nothing open — queue clear."
      />
    </div>
  );
}

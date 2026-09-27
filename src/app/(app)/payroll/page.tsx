import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import PayrollTable, { type PayRow } from "@/components/PayrollTable";

export const dynamic = "force-dynamic";

const MAE_EMAILS = ["mae@caseflow.app", "rmae.aica@gmail.com"];

function manilaToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
}

export default async function Payroll({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login");
  if (!MAE_EMAILS.includes((ctx.email ?? "").toLowerCase())) redirect("/");

  const { from: qFrom, to: qTo } = await searchParams;
  const today = manilaToday();
  const from = qFrom || today.slice(0, 8) + "01";
  const to = qTo || today;

  const { data } = await ctx.supabase.rpc("payroll", { p_start: from, p_end: to });
  const rows = (data ?? []) as PayRow[];

  return (
    <div className="max-w-[1200px] mx-auto space-y-6">
      <section className="space-y-1">
        <p className="font-label-mono text-label-mono text-on-surface-variant uppercase">Mae · private</p>
        <h2 className="font-display-lg text-[40px] leading-none text-on-surface font-bold tracking-tight">Payroll</h2>
      </section>
      <PayrollTable rows={rows} from={from} to={to} />
    </div>
  );
}

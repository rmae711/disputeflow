import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import AddCaseForm from "@/components/AddCaseForm";

export const dynamic = "force-dynamic";

export default async function AddCasePage() {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login");

  const { data: stores } = await ctx.supabase
    .from("stores")
    .select("slug, name")
    .eq("active", true)
    .order("name");

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <section className="space-y-1">
        <p className="font-label-mono text-label-mono text-on-surface-variant uppercase">Manual entry</p>
        <h2 className="font-display-lg text-[40px] leading-none text-on-surface font-bold tracking-tight">Add a Case</h2>
        <p className="text-body-md text-on-surface-variant">
          Log a dispute the Whop webhook didn&apos;t catch. It enters your queue as a live case.
        </p>
      </section>

      <AddCaseForm stores={stores ?? []} />
    </div>
  );
}

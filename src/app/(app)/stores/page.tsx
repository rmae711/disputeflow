import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import StoreAdmin from "@/components/StoreAdmin";

export const dynamic = "force-dynamic";

export default async function StoresPage() {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login");
  if (!ctx.isManager) redirect("/");

  const { data: stores } = await ctx.supabase
    .from("stores")
    .select(
      "id, slug, name, active, processors, carrier_intl, carrier_lastmile, language, shopify_url, primary_color",
    )
    .order("name");

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <section className="space-y-1">
        <p className="font-label-mono text-label-mono text-on-surface-variant uppercase">Configuration</p>
        <h2 className="font-display-lg text-[40px] leading-none text-on-surface font-bold tracking-tight">Stores</h2>
        <p className="text-body-md text-on-surface-variant">
          Add or edit the storefronts CaseFlow handles. Whop signing secrets are managed separately, in the database.
        </p>
      </section>

      <StoreAdmin stores={stores ?? []} />
    </div>
  );
}

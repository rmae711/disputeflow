import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth";
import AddStore from "@/components/AddStore";
import AddAgent from "@/components/AddAgent";
import ManageAgents from "@/components/ManageAgents";
import ChangePassword from "@/components/ChangePassword";

const MAE_EMAILS = ["mae@caseflow.app", "rmae.aica@gmail.com"];

export const dynamic = "force-dynamic";

async function saveConfig(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const per = String(formData.get("auto_assign_per_agent") || "").trim();
  const kud = String(formData.get("kudos_target") || "").trim();
  if (/^\d{1,4}$/.test(per)) await supabase.rpc("set_app_config", { p_key: "auto_assign_per_agent", p_value: per });
  if (/^\d{1,4}$/.test(kud)) await supabase.rpc("set_app_config", { p_key: "kudos_target", p_value: kud });
  revalidatePath("/settings");
  revalidatePath("/agents");
}

const JOBS = [
  { name: "Auto-assign cases", when: "8:00 AM PHT daily", detail: "Tops each available agent up to the daily cap (nearest deadline, all stores)." },
  { name: "Kudos", when: "9:00 AM PHT daily", detail: "Celebrates yesterday's KPI achievers in the disputes-team channel." },
  { name: "Disputes team check-in", when: "3:00 PM PHT daily", detail: "Today's counts + due-today/overdue to the disputes-team channel." },
  { name: "Top disputed products digest", when: "6:00 PM PHT daily", detail: "Top products (today/week/month) to the managers channel." },
  { name: "Pre-shipment warning auto-flag", when: "every 15 min", detail: "Flags new warning + Info-received cases to disputes-priority." },
];

export default async function Settings() {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login");
  const supabase = ctx.supabase;
  const isManager = ctx.isManager;
  const isMae = MAE_EMAILS.includes((ctx.email ?? "").toLowerCase());

  // Manager-only data (agents visiting Settings just get the password panel).
  let cfg: Record<string, string> = {};
  let stores: { name: string; active: boolean; shopify_url: string | null }[] = [];
  let storeOptions: { slug: string; name: string }[] = [];
  let agents: { display_name: string | null; available: boolean | null; department: string | null }[] = [];
  let manageAgents: unknown[] = [];
  if (isMae) {
    const { data } = await supabase.rpc("manage_agents_list");
    manageAgents = Array.isArray(data) ? data : [];
  }
  if (isManager) {
    const [{ data: cfgData }, { data: agentRoles }, { data: storeRows }] = await Promise.all([
      supabase.rpc("get_app_config"),
      supabase.from("user_roles").select("user_id").eq("role", "agent"),
      supabase.from("stores").select("name, slug, active, shopify_url").order("name"),
    ]);
    stores = (storeRows ?? []) as typeof stores;
    storeOptions = ((storeRows ?? []) as { slug: string; name: string }[]).map((s) => ({ slug: s.slug, name: s.name }));
    cfg = (cfgData ?? {}) as Record<string, string>;
    const agentUserIds = (agentRoles ?? []).map((r) => r.user_id);
    const { data: profiles } = await supabase
      .from("profiles")
      .select("display_name, available, department")
      .in("user_id", agentUserIds.length ? agentUserIds : ["00000000-0000-0000-0000-000000000000"]);
    agents = ((profiles ?? []) as typeof agents).sort((a, b) => (a.display_name || "").localeCompare(b.display_name || ""));
  }

  return (
    <div className="max-w-[1000px] mx-auto space-y-8">
      <section className="space-y-1">
        <p className="font-label-mono text-label-mono text-on-surface-variant uppercase">{isManager ? "Management" : "Account"}</p>
        <h2 className="font-display-lg text-[40px] leading-none text-on-surface font-bold tracking-tight">Settings</h2>
      </section>

      {/* Everyone can change their own password */}
      <ChangePassword />

      {/* Mae only: create + manage agents */}
      {isMae && <AddAgent stores={storeOptions} />}
      {isMae && <ManageAgents agents={manageAgents as React.ComponentProps<typeof ManageAgents>["agents"]} storeOptions={storeOptions} />}

      {/* Manager-only settings below */}
      {isManager && (<>
      {/* Stores */}
      <div className="space-y-4">
        <AddStore />
        {stores.length > 0 && (
          <section className="glass-card inner-stroke rounded-xl p-6 space-y-3">
            <h3 className="font-headline-md text-body-lg font-bold">Connected stores <span className="text-on-surface-variant font-normal">({stores.length})</span></h3>
            <div className="flex flex-wrap gap-2">
              {stores.map((s) => (
                <span key={s.name} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-bold border ${s.active ? "bg-primary/10 text-primary border-primary/25" : "bg-surface-container text-on-surface-variant border-outline-variant"}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${s.active ? "bg-primary" : "bg-on-surface-variant/40"}`} />
                  {s.name}
                </span>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Editable config */}
      <form action={saveConfig} className="glass-card inner-stroke rounded-xl p-6 space-y-5">
        <div>
          <h3 className="font-headline-md text-body-lg font-bold">Targets</h3>
          <p className="text-[12px] text-on-surface-variant">Applied by the daily automations.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <label className="space-y-1.5">
            <span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Auto-assign per agent / day</span>
            <input name="auto_assign_per_agent" type="number" min={0} max={9999} defaultValue={cfg.auto_assign_per_agent ?? "30"}
              className="w-full bg-surface-container-high border border-outline-variant rounded-lg px-3 py-2 text-on-surface text-body-md focus:outline-none focus:border-primary" />
            <span className="text-[11px] text-on-surface-variant/70">Cases each available agent is topped up to daily.</span>
          </label>
          <label className="space-y-1.5">
            <span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Kudos target (answered / day)</span>
            <input name="kudos_target" type="number" min={1} max={9999} defaultValue={cfg.kudos_target ?? "25"}
              className="w-full bg-surface-container-high border border-outline-variant rounded-lg px-3 py-2 text-on-surface text-body-md focus:outline-none focus:border-primary" />
            <span className="text-[11px] text-on-surface-variant/70">Answer this many in a day to earn next-morning kudos.</span>
          </label>
        </div>
        <button type="submit" className="bg-primary hover:bg-primary-container text-on-primary px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 active:scale-95 w-fit">
          <span className="material-symbols-outlined text-[18px]">save</span> Save targets
        </button>
      </form>

      {/* Agent availability */}
      <section className="glass-card inner-stroke rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-headline-md text-body-lg font-bold">Agent availability</h3>
            <p className="text-[12px] text-on-surface-variant">Unavailable agents get no new assignments.</p>
          </div>
          <Link href="/agents" className="text-[13px] font-bold text-primary hover:underline">Manage in Agents →</Link>
        </div>
        <div className="flex flex-wrap gap-2">
          {agents.map((a) => (
            <span key={a.display_name} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-bold border ${a.available !== false ? "bg-primary/10 text-primary border-primary/25" : "bg-error/10 text-error border-error/25"}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${a.available !== false ? "bg-primary" : "bg-error"}`} />
              {a.display_name}
            </span>
          ))}
        </div>
      </section>

      {/* Automations */}
      <section className="glass-card inner-stroke rounded-xl p-6 space-y-4">
        <div>
          <h3 className="font-headline-md text-body-lg font-bold">Automations</h3>
          <p className="text-[12px] text-on-surface-variant">Scheduled jobs running for the disputes team.</p>
        </div>
        <div className="divide-y divide-outline-variant">
          {JOBS.map((j) => (
            <div key={j.name} className="flex items-start justify-between gap-4 py-3">
              <div>
                <p className="font-semibold text-on-surface text-body-md">{j.name}</p>
                <p className="text-[12px] text-on-surface-variant">{j.detail}</p>
              </div>
              <span className="font-label-mono text-[11px] text-on-surface-variant whitespace-nowrap">{j.when}</span>
            </div>
          ))}
        </div>
      </section>
      </>)}
    </div>
  );
}

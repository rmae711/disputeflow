import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import Sidebar from "@/components/Sidebar";
import TopTabs from "@/components/TopTabs";
import ShiftButton from "@/components/ShiftButton";
import GlobalSearch from "@/components/GlobalSearch";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login");
  const { supabase, isManager, displayName, role } = ctx;
  const MAE_EMAILS = ["mae@caseflow.app", "rmae.aica@gmail.com"];
  const isMae = MAE_EMAILS.includes((ctx.email ?? "").toLowerCase());

  let openCount = 0;
  let overdueCount = 0;
  if (isManager) {
    const nowIso = new Date().toISOString();
    const [openRes, overdueRes] = await Promise.all([
      supabase.from("disputes").select("id", { count: "exact", head: true }).in("status", ["needs_response", "in_progress"]),
      supabase
        .from("disputes")
        .select("id", { count: "exact", head: true })
        .eq("status", "needs_response")
        .lt("response_deadline", nowIso),
    ]);
    openCount = openRes.count ?? 0;
    overdueCount = overdueRes.count ?? 0;
  }

  return (
    <div className="min-h-screen">
      <Sidebar
        displayName={displayName}
        role={role}
        isManager={isManager}
        openCount={openCount}
        overdueCount={overdueCount}
        isMae={isMae}
      />

      {/* Top bar */}
      <header className="h-16 sticky top-0 z-40 bg-surface border-b border-outline-variant flex justify-between items-center px-8 ml-0 lg:ml-[240px]">
        <div className="flex items-center gap-6 min-w-0">
          <h2 className="font-label-mono text-label-mono text-on-surface-variant uppercase tracking-widest hidden xl:block">
            {isManager ? "Operations" : "Workspace"}
          </h2>
          <TopTabs isManager={isManager} />
          <GlobalSearch />
        </div>
        <div className="flex items-center gap-3">
          <ShiftButton />
          {isManager && (
            <>
              <div className="hidden md:flex items-center gap-2 bg-surface-container px-3 py-1.5 rounded-lg border border-outline-variant text-on-surface-variant">
                <span className="material-symbols-outlined text-[18px]">calendar_today</span>
                <span className="font-label-mono text-[12px]">Last 30 days</span>
                <span className="material-symbols-outlined text-[18px]">expand_more</span>
              </div>
              <button className="bg-primary hover:bg-primary-container text-on-primary px-4 py-1.5 rounded-lg font-bold flex items-center gap-2 transition-all active:scale-95 shadow-[0_0_15px_rgba(78,222,163,0.2)]">
                <span className="material-symbols-outlined text-[18px]">sync</span>
                <span className="hidden sm:inline">Sync WHOP</span>
              </button>
              <div className="h-6 w-px bg-outline-variant hidden sm:block" />
            </>
          )}
          <div className="relative">
            <span className="material-symbols-outlined text-on-surface-variant">notifications</span>
            <span className="absolute top-0 right-0 w-2 h-2 bg-error rounded-full ring-2 ring-surface" />
          </div>
        </div>
      </header>

      {/* Main canvas */}
      <main className="ml-0 lg:ml-[240px] p-6 md:p-8 min-h-screen">
        {children}
      </main>
    </div>
  );
}

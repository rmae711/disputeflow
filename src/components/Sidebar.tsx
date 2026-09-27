"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type NavItem = {
  label: string;
  icon: string;
  href: string;
  badge?: { value: string | number; tone?: "error" | "neutral" };
  ready?: boolean;
};

export default function Sidebar({
  displayName,
  role,
  isManager,
  openCount,
  overdueCount,
  isMae = false,
}: {
  displayName: string;
  role: string;
  isManager: boolean;
  openCount: number;
  overdueCount: number;
  isMae?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const managerNav: NavItem[] = [
    { label: "Operations", icon: "dashboard", href: "/", ready: true },
    { label: "Cases", icon: "folder_open", href: "/cases", ready: true, badge: { value: overdueCount > 0 ? `${openCount} · ${overdueCount} overdue` : openCount, tone: overdueCount > 0 ? "error" : "neutral" } },
    { label: "Resolution Center", icon: "support_agent", href: "/resolution", ready: true },
    { label: "Info / Unfulfilled", icon: "inventory_2", href: "/unfulfilled", ready: true },
    { label: "Add a Case", icon: "add_circle", href: "/add", ready: true },
    { label: "Evidence Docs", icon: "local_shipping", href: "/bol", ready: true },
    { label: "Alerts / RDR", icon: "notifications_active", href: "/alerts", ready: true },
    { label: "Auto-Cancellations", icon: "block", href: "/cancellations", ready: true },
    { label: "Stores", icon: "store", href: "/stores", ready: true },
    { label: "Agents", icon: "group", href: "/agents", ready: true },
    { label: "Attendance", icon: "schedule", href: "/attendance", ready: true },
    { label: "Team KPIs", icon: "leaderboard", href: "/team-kpis", ready: true },
    { label: "Dispute Analytics", icon: "analytics", href: "/analytics", ready: true },
    { label: "Reports", icon: "assessment", href: "/reports", ready: true },
    ...(isMae ? [{ label: "Payroll", icon: "payments", href: "/payroll", ready: true } as NavItem] : []),
    { label: "Guide", icon: "menu_book", href: "/guide", ready: true },
    { label: "Settings", icon: "settings", href: "/settings", ready: true },
  ];

  const agentNav: NavItem[] = [
    { label: "My Queue", icon: "inbox", href: "/queue", ready: true },
    { label: "Cases", icon: "folder_open", href: "/cases", ready: true },
    { label: "Resolution Center", icon: "support_agent", href: "/resolution", ready: true },
    { label: "Add a Case", icon: "add_circle", href: "/add", ready: true },
    { label: "Evidence Docs", icon: "local_shipping", href: "/bol", ready: true },
    { label: "My Stats", icon: "insights", href: "/stats", ready: true },
    { label: "Guide", icon: "menu_book", href: "/guide", ready: true },
    { label: "Settings", icon: "settings", href: "/settings", ready: true },
  ];

  const nav = isManager ? managerNav : agentNav;

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <aside className="w-[240px] h-screen fixed left-0 top-0 border-r border-outline-variant bg-surface-container-lowest flex flex-col py-6 px-4 z-50">
      {/* Brand */}
      <div className="mb-10 flex items-center gap-3">
        <div className="w-9 h-9 bg-primary rounded-lg flex items-center justify-center shadow-[0_0_20px_rgba(78,222,163,0.25)]">
          <span className="material-symbols-outlined text-on-primary">gavel</span>
        </div>
        <div>
          <h1 className="font-headline-md text-body-lg font-bold text-on-surface leading-tight">CaseFlow</h1>
          <p className="text-[10px] uppercase tracking-widest text-outline">{isManager ? "Management" : "Agent"}</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-1 custom-scrollbar overflow-y-auto pr-1">
        {nav.map((item) => {
          const active = item.ready && pathname === item.href;
          const base = "flex items-center gap-3 py-2.5 px-3 rounded-lg transition-all duration-200 justify-between";
          const state = active
            ? "text-primary font-bold bg-surface-container-high"
            : item.ready
              ? "text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high"
              : "text-on-surface-variant/50 hover:text-on-surface-variant hover:bg-surface-container-high/60 cursor-default";
          return (
            <Link key={item.label} href={item.href} className={`${base} ${state}`}>
              <span className="flex items-center gap-3">
                <span className="material-symbols-outlined">{item.icon}</span>
                <span className="text-body-md">{item.label}</span>
              </span>
              {item.badge != null && (
                <span
                  className={`text-[10px] font-label-mono px-1.5 py-0.5 rounded ${
                    item.badge.tone === "error" ? "text-error" : "bg-surface-container-highest text-outline"
                  }`}
                >
                  {item.badge.value}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* User footer */}
      <div className="mt-auto pt-6 border-t border-outline-variant">
        <div className="flex items-center gap-3 px-2 py-2">
          <div className="w-10 h-10 rounded-full bg-primary/15 border border-primary/25 flex items-center justify-center">
            <span className="font-bold text-primary">{displayName.slice(0, 1).toUpperCase()}</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-on-surface truncate">{displayName}</p>
            <p className="text-[12px] text-on-surface-variant capitalize">{role}</p>
          </div>
          <button
            onClick={signOut}
            className="text-on-surface-variant hover:text-error transition-colors"
            title="Sign out"
            aria-label="Sign out"
          >
            <span className="material-symbols-outlined">logout</span>
          </button>
        </div>
      </div>
    </aside>
  );
}

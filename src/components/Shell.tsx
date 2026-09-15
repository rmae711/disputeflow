"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { NavItem } from "./ui";

const AGENT_NAV = [
  ["/agent", "My Queue"],
  ["/agent/stats", "My Stats"],
  ["/agent/submitted", "My Submitted Cases"],
  ["/agent/deadlines", "Deadlines"],
  ["/agent/evidence", "Evidence"],
  ["/agent/cheatsheet", "Cheat Sheet"],
  ["/agent/rebuttals", "Rebuttals"],
  ["/agent/passed", "Passed"],
] as const;

const MANAGER_NAV = [
  ["/manager", "Operations"],
  ["/manager/encoding", "Encoding"],
  ["/manager/open", "Open"],
  ["/manager/overdue", "Overdue"],
  ["/manager/review", "Under Review"],
  ["/manager/alerts", "Alerts / RDR"],
  ["/manager/rules", "RDR Rules"],
  ["/manager/closed", "Closed"],
  ["/manager/reconciliation", "Reconciliation"],
  ["/manager/stores", "Stores"],
  ["/manager/agents", "Agents"],
  ["/manager/analytics", "Dispute Analytics"],
  ["/manager/reports", "Reports"],
  ["/manager/email", "Email Queue"],
  ["/manager/refunds", "Refund Queue"],
] as const;

export function Shell({
  role,
  children,
}: {
  role: "agent" | "manager";
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const nav = role === "agent" ? AGENT_NAV : MANAGER_NAV;
  const other = role === "agent" ? "manager" : "agent";

  return (
    <div className="flex min-h-screen">
      <aside className="w-56 shrink-0 border-r border-line bg-ink px-3 py-4">
        <div className="mb-6 px-2">
          <div className="font-head text-lg font-semibold text-gold">
            DisputeFlow
          </div>
          <div className="text-[11px] uppercase tracking-widest text-slate-500">
            {role} view
          </div>
        </div>
        <nav className="space-y-0.5">
          {nav.map(([href, label]) => (
            <NavItem
              key={href}
              href={href}
              label={label}
              active={pathname === href}
            />
          ))}
        </nav>
        <div className="mt-6 border-t border-line pt-4">
          <Link
            href={`/${other}`}
            className="block rounded-md px-3 py-1.5 text-xs text-slate-400 hover:bg-panel hover:text-ice"
          >
            ↔ Switch to {other} view
          </Link>
        </div>
      </aside>
      <main className="flex-1 px-8 py-6">{children}</main>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export type AgentOpt = { id: string; display_name: string | null; available: boolean | null };

// Manager control: assign one case to an agent (or unassign). Compact enough to
// sit in a Cases list row; also used on the dispute page.
export default function AssignCase({ disputeId, currentAgentId, agents, compact }: {
  disputeId: string; currentAgentId: string | null; agents: AgentOpt[]; compact?: boolean;
}) {
  const router = useRouter();
  const [val, setVal] = useState(currentAgentId ?? "");
  const [busy, setBusy] = useState(false);

  async function change(next: string) {
    setVal(next);
    setBusy(true);
    await createClient().rpc("assign_case", { p_dispute_id: disputeId, p_agent_id: next || null });
    setBusy(false);
    router.refresh();
  }

  // Stop the surrounding row-link from navigating when interacting with the dropdown.
  const stop = (e: React.SyntheticEvent) => { e.stopPropagation(); };

  return (
    <div onClick={stop} onMouseDown={stop} className={compact ? "" : "space-y-1"}>
      {!compact && <span className="text-[11px] uppercase tracking-wider text-on-surface-variant">Assigned agent</span>}
      <div className="relative inline-flex items-center">
        <select
          value={val}
          disabled={busy}
          onChange={(e) => change(e.target.value)}
          className={`appearance-none bg-surface-container-high border rounded-lg pl-2.5 pr-7 py-1.5 text-[12px] font-bold focus:outline-none focus:border-primary disabled:opacity-50 ${val ? "border-primary/30 text-primary" : "border-amber-400/30 text-amber-500"}`}
        >
          <option value="">Unassigned</option>
          {agents.map((a) => (
            <option key={a.id} value={a.id} className="text-on-surface">
              {a.display_name}{a.available === false ? " (off)" : ""}
            </option>
          ))}
        </select>
        <span className="material-symbols-outlined text-[16px] text-on-surface-variant absolute right-1.5 pointer-events-none">{busy ? "hourglass_top" : "expand_more"}</span>
      </div>
    </div>
  );
}

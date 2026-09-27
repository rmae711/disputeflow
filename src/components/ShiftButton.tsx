"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type State = {
  state: "in" | "out";
  clock_in_at?: string;
  on_lunch?: boolean;
  on_break?: boolean;
  pause_started_at?: string | null;
  net_seconds?: number;
  break_seconds?: number;
  break_allowance_seconds?: number;
};

function fmt(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
function since(iso: string): number {
  return Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
}

// Shift control in the top bar. Shift-based (not calendar-day), so it keeps counting
// past midnight. Working → Lunch / Break / End day. On a pause → End lunch / End break.
// "End day" clocks out AND sends the EOD report; Lunch/Break just pause the net timer.
export default function ShiftButton() {
  const [st, setSt] = useState<State | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [, tick] = useState(0);
  // base net seconds captured at last fetch, plus the wall-clock time of that fetch
  const base = useRef<{ net: number; at: number }>({ net: 0, at: Date.now() });

  function apply(s: State) {
    base.current = { net: Number(s.net_seconds) || 0, at: Date.now() };
    setSt(s);
  }

  useEffect(() => {
    createClient().rpc("my_shift_state").then(({ data }) => apply((data as State) ?? { state: "out" }));
  }, []);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);
  // Re-sync with the server every 60s while clocked in, so an auto-ended break
  // (the 30-min cap) is reflected without a manual refresh.
  useEffect(() => {
    if (st?.state !== "in") return;
    const id = setInterval(() => {
      createClient().rpc("my_shift_state").then(({ data }) => apply((data as State) ?? { state: "out" }));
    }, 60000);
    return () => clearInterval(id);
  }, [st?.state]);

  async function act(action: string, sendEod = false) {
    setBusy(true);
    setNote(null);
    const supabase = createClient();
    const { data } = await supabase.rpc("shift_action", { p_action: action });
    if (data && !(data as { error?: string }).error) {
      const next = data as State;
      apply(next);
      if (sendEod && next.state === "out") {
        supabase.functions
          .invoke("eod-report", { body: {} })
          .then(({ data: res }) => setNote(res?.sent ? "EOD sent ✓" : "Shift ended"))
          .catch(() => setNote("Shift ended"));
      }
    }
    setBusy(false);
  }

  if (!st) return null;

  const btn = "flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold text-[13px] transition-all active:scale-95 disabled:opacity-50 border";
  const neutral = "bg-surface-container text-on-surface-variant border-outline-variant hover:text-on-surface";
  const primary = "bg-primary/10 text-primary border-primary/30 hover:bg-primary/20 shadow-[0_0_15px_rgba(78,222,163,0.15)]";
  const warn = "bg-amber-400/10 text-amber-500 border-amber-400/30 hover:bg-amber-400/20";

  // Clocked out
  if (st.state === "out") {
    return (
      <button type="button" onClick={() => act("clock_in")} disabled={busy} title="Start your shift" className={`${btn} ${neutral}`}>
        <span className="w-2 h-2 rounded-full bg-on-surface-variant/50" />
        <span className="material-symbols-outlined text-[18px]">login</span>
        <span className="hidden sm:inline">{busy ? "…" : "Clock in"}</span>
      </button>
    );
  }

  // Net worked this shift. Lunch is UNPAID (net frozen). Break is paid only up to the
  // daily allowance (30 min); beyond that it's unpaid so net stops advancing.
  const elapsed = (Date.now() - base.current.at) / 1000;
  const allowance = Number(st.break_allowance_seconds ?? 1800);
  const paidBreakRemaining = Math.max(0, allowance - Number(st.break_seconds ?? 0));
  const breakNow = Number(st.break_seconds ?? 0) + (st.on_break ? elapsed : 0);
  const overBreak = breakNow > allowance;
  const netNow = st.on_lunch
    ? base.current.net
    : st.on_break
      ? base.current.net + Math.min(elapsed, paidBreakRemaining) // freezes once allowance used up
      : base.current.net + elapsed;
  const workedRunning = (
    <span className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[13px] font-bold ${st.on_break && overBreak ? "border-outline-variant bg-surface-container text-on-surface-variant" : "border-primary/30 bg-primary/10 text-primary"}`} title="Net worked this shift — lunch excluded; break paid up to 30 min/day">
      <span className={`w-2 h-2 rounded-full ${st.on_break && overBreak ? "bg-on-surface-variant/50" : "bg-primary animate-pulse"}`} />
      <span className="font-label-mono text-[11px]">{fmt(netNow)}</span>
    </span>
  );
  // Frozen worked chip — used only during lunch (unpaid); stays visible but stopped.
  const workedFrozen = (
    <span className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface-container text-on-surface-variant text-[13px] font-bold" title="Working time — paused for lunch (unpaid)">
      <span className="material-symbols-outlined text-[15px]">pause</span>
      <span className="font-label-mono text-[11px]">{fmt(base.current.net)}</span>
    </span>
  );

  // On lunch (UNPAID) — working clock frozen, lunch clock counting up
  if (st.on_lunch) {
    return (
      <div className="flex items-center gap-1.5">
        {workedFrozen}
        <span className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-amber-400/40 bg-amber-400/10 text-amber-500 text-[13px] font-bold">
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          <span className="material-symbols-outlined text-[16px]">restaurant</span>
          <span className="font-label-mono text-[11px]">Lunch {st.pause_started_at ? fmt(since(st.pause_started_at)) : "0m"}</span>
        </span>
        <button type="button" onClick={() => act("lunch_end")} disabled={busy} className={`${btn} ${primary}`}>
          <span className="material-symbols-outlined text-[18px]">play_arrow</span>
          <span className="hidden sm:inline">End lunch</span>
        </button>
      </div>
    );
  }

  // On break — paid up to the 30 min/day allowance, then unpaid (net freezes).
  if (st.on_break) {
    const chipCls = overBreak ? "border-error/40 bg-error/10 text-error" : "border-amber-400/40 bg-amber-400/10 text-amber-500";
    return (
      <div className="flex items-center gap-1.5">
        {workedRunning}
        <span className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[13px] font-bold ${chipCls}`} title={overBreak ? "Break allowance used up — this time is unpaid" : "Break (paid up to 30 min/day)"}>
          <span className={`w-2 h-2 rounded-full animate-pulse ${overBreak ? "bg-error" : "bg-amber-400"}`} />
          <span className="material-symbols-outlined text-[16px]">local_cafe</span>
          <span className="font-label-mono text-[11px]">Break {st.pause_started_at ? fmt(since(st.pause_started_at)) : "0m"}{overBreak ? " · unpaid" : ""}</span>
        </span>
        <button type="button" onClick={() => act("break_end")} disabled={busy} className={`${btn} ${primary}`}>
          <span className="material-symbols-outlined text-[18px]">play_arrow</span>
          <span className="hidden sm:inline">End break</span>
        </button>
      </div>
    );
  }

  // Working
  return (
    <div className="flex items-center gap-1.5">
      {workedRunning}
      <button type="button" onClick={() => act("lunch_start")} disabled={busy} title="Go on lunch (unpaid — pauses the clock)" className={`${btn} ${warn}`}>
        <span className="material-symbols-outlined text-[18px]">restaurant</span>
        <span className="hidden lg:inline">Lunch</span>
      </button>
      <button type="button" onClick={() => act("break_start")} disabled={busy} title="Take a break (paid up to 30 min/day, then unpaid)" className={`${btn} ${warn}`}>
        <span className="material-symbols-outlined text-[18px]">local_cafe</span>
        <span className="hidden lg:inline">Break</span>
      </button>
      <button type="button" onClick={() => act("clock_out", true)} disabled={busy} title="End your day and send the EOD report" className={`${btn} ${primary}`}>
        <span className="material-symbols-outlined text-[18px]">nightlight</span>
        <span className="hidden sm:inline">{busy ? "…" : "End day"}</span>
      </button>
      {note && <span className="hidden lg:inline text-[11px] text-on-surface-variant">{note}</span>}
    </div>
  );
}

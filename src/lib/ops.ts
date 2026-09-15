// Operations dashboard rollups — everything the manager Operations page renders.
//
// Three different anchors are in play and they are NOT interchangeable:
//   · live counters   → today (open work, deadlines, exposure)
//   · monthly cohort  → receivedAt (a month's intake, followed to its outcome)
//   · locked win rate → decisionAt inside the rolling window (winrate.ts)
// Every panel states which one it uses, because mixing them is how a dashboard
// starts disagreeing with the Win Rate Tracker.

import type { DisputeCase, Outcome } from "./types";
import {
  DEFLECTED_OUTCOME,
  bucketOf,
  computeWinRate,
  inWindow,
  type WinRateResult,
} from "./winrate";

// ----- date helpers -------------------------------------------------------

const DAY = 86_400_000;

export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function sameDay(iso: string | null | undefined, d: Date): boolean {
  if (!iso) return false;
  const a = new Date(iso);
  return (
    a.getFullYear() === d.getFullYear() &&
    a.getMonth() === d.getMonth() &&
    a.getDate() === d.getDate()
  );
}

/** "2026-09" — the month selector's URL value. */
export function monthParam(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(d: Date): string {
  return d.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}

export function shiftMonth(d: Date, delta: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + delta, 1);
}

/** Parse ?m=YYYY-MM, falling back to the month containing `fallback`. */
export function parseMonth(raw: string | undefined, fallback: Date): Date {
  const m = raw?.match(/^(\d{4})-(\d{2})$/);
  if (!m) return new Date(fallback.getFullYear(), fallback.getMonth(), 1);
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  if (month < 0 || month > 11) {
    return new Date(fallback.getFullYear(), fallback.getMonth(), 1);
  }
  return new Date(year, month, 1);
}

function inMonth(iso: string | null | undefined, month: Date): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  return (
    d.getFullYear() === month.getFullYear() && d.getMonth() === month.getMonth()
  );
}

/** Cases whose dispute notification landed in the given month. */
export function receivedIn(cases: DisputeCase[], month: Date): DisputeCase[] {
  return cases.filter((c) => inMonth(c.receivedAt, month));
}

// ----- shared predicates --------------------------------------------------

export function isOpen(c: DisputeCase): boolean {
  return c.outcome === "Open";
}

export function isOverdue(c: DisputeCase, ref: Date): boolean {
  if (!c.deadline || c.submittedAt) return false;
  return new Date(c.deadline) < ref;
}

export function dueWithin(c: DisputeCase, ref: Date, hours: number): boolean {
  if (!c.deadline || c.submittedAt) return false;
  const diff = new Date(c.deadline).getTime() - ref.getTime();
  return diff >= 0 && diff <= hours * 3_600_000;
}

// Settlement wins — the ladder working. A subset of the Win bucket, shown
// separately so a high win rate that is all settlements is visible as such.
const SETTLED: Outcome[] = [
  "Cancelled",
  "Offer accepted",
  "Refunded - customer retracted",
];

// Refunds that never counted: genuine cancellations and returned merchandise.
// EXCLUDED under the locked definition — never in a win-rate numerator or
// denominator, but they are real money out, so they get their own column.
const REFUNDED: Outcome[] = [
  "Refund - genuine cancellation",
  "Refunded - returned merchandise",
];

/**
 * Evidence gap — an open Seller-Protection case (INR / Unauthorized) that is
 * missing the proof it will be won on. These are the cases that quietly become
 * losses, so they are the dashboard's early warning.
 */
export function hasEvidenceGap(c: DisputeCase): boolean {
  if (!isOpen(c)) return false;
  if (c.caseType === "INR") {
    const e = c.evidence;
    return !e?.trackingNumber || !e?.deliveredAt || !e?.deliveryAddress;
  }
  if (c.caseType === "Unauthorized") {
    const e = c.unauthEvidence;
    return !e?.paymentId || !e?.authKey || !e?.klaviyoOpens?.length;
  }
  return false;
}

// ----- today at a glance --------------------------------------------------

export interface Glance {
  receivedToday: number;
  dueToday: number;
  overdue: number;
  answeredToday: number;
  unassigned: number;
  evidenceGaps: number;
  protectedOpen: number; // INR + Unauthorized still open (the gap denominator)
}

export function glance(cases: DisputeCase[], ref: Date): Glance {
  const open = cases.filter(isOpen);
  return {
    receivedToday: cases.filter((c) => sameDay(c.receivedAt, ref)).length,
    dueToday: open.filter((c) => sameDay(c.deadline, ref) && !c.submittedAt)
      .length,
    overdue: cases.filter((c) => isOverdue(c, ref)).length,
    answeredToday: cases.filter((c) => sameDay(c.submittedAt, ref)).length,
    unassigned: open.filter((c) => !c.agent).length,
    evidenceGaps: cases.filter(hasEvidenceGap).length,
    protectedOpen: open.filter(
      (c) => c.caseType === "INR" || c.caseType === "Unauthorized",
    ).length,
  };
}

// ----- headline cards + 14-day trend -------------------------------------

/** State of the book as it stood at the end of `day`. */
function snapshot(cases: DisputeCase[], day: Date) {
  const end = new Date(startOfDay(day).getTime() + DAY - 1);
  const live = cases.filter((c) => {
    if (new Date(c.receivedAt) > end) return false; // not received yet
    return !c.decisionAt || new Date(c.decisionAt) > end; // still undecided
  });
  return {
    open: live.length,
    overdue: live.filter(
      (c) => c.deadline && new Date(c.deadline) < end && !c.submittedAt,
    ).length,
    unassigned: live.filter((c) => !c.agent).length,
    atRisk: live.reduce((sum, c) => sum + c.amount, 0),
  };
}

export interface Headline {
  openDisputes: number;
  overdue: number;
  unassigned: number;
  atRisk: number; //         EUR exposure carried by undecided cases
  dueToday: number;
  refundsPending: number; // refunds agreed but not yet paid out
  refundsValue: number; //   EUR sitting in the payout queue
  oldestUnassigned: string | null; // earliest deadline in the unassigned pool
  // Movement since yesterday, for the delta badges.
  delta: { open: number; overdue: number; unassigned: number; atRisk: number };
  trend: {
    open: number[];
    overdue: number[];
    unassigned: number[];
    atRisk: number[];
    refunds: number[];
  };
}

export function headline(
  cases: DisputeCase[],
  ref: Date,
  days = 14,
): Headline {
  const trend = {
    open: [],
    overdue: [],
    unassigned: [],
    atRisk: [],
    refunds: [],
  } as Headline["trend"];
  for (let i = days - 1; i >= 0; i--) {
    const at = new Date(ref.getTime() - i * DAY);
    const s = snapshot(cases, at);
    trend.open.push(s.open);
    trend.overdue.push(s.overdue);
    trend.unassigned.push(s.unassigned);
    trend.atRisk.push(s.atRisk);
    // Refunds agreed by the end of that day and still not paid out.
    const end = new Date(startOfDay(at).getTime() + DAY - 1);
    trend.refunds.push(
      cases.filter(
        (c) =>
          c.refund &&
          new Date(c.refund.requestedAt) <= end &&
          (!c.refund.paidAt || new Date(c.refund.paidAt) > end),
      ).length,
    );
  }
  const today = snapshot(cases, ref);
  const yesterday = snapshot(cases, new Date(ref.getTime() - DAY));

  const unassignedDeadlines = cases
    .filter((c) => isOpen(c) && !c.agent && c.deadline)
    .map((c) => c.deadline!)
    .sort();

  const pending = cases.filter((c) => c.refund && !c.refund.paidAt);

  return {
    openDisputes: today.open,
    overdue: today.overdue,
    unassigned: today.unassigned,
    atRisk: today.atRisk,
    dueToday: cases.filter(
      (c) => isOpen(c) && !c.submittedAt && sameDay(c.deadline, ref),
    ).length,
    refundsPending: pending.length,
    refundsValue: pending.reduce((sum, c) => sum + c.refund!.amount, 0),
    oldestUnassigned: unassignedDeadlines[0] ?? null,
    delta: {
      open: today.open - yesterday.open,
      overdue: today.overdue - yesterday.overdue,
      unassigned: today.unassigned - yesterday.unassigned,
      atRisk: Math.round(today.atRisk - yesterday.atRisk),
    },
    trend,
  };
}

// ----- priority alerts ----------------------------------------------------

export type AlertLevel = "clear" | "watch" | "urgent";

export interface PriorityAlert {
  id: string;
  title: string;
  note: string;
  level: AlertLevel;
  href: string;
}

const ALERT_ORDER: Record<AlertLevel, number> = { urgent: 0, watch: 1, clear: 2 };

export function priorityAlerts(
  cases: DisputeCase[],
  ref: Date,
): PriorityAlert[] {
  const g = glance(cases, ref);
  const dueIn48h = cases.filter((c) => dueWithin(c, ref, 48)).length;

  const alerts: PriorityAlert[] = [
    {
      id: "overdue",
      title: `${g.overdue} Overdue`,
      note: "Past response deadline",
      // A missed submission is a same-day RED under the KPI Standard.
      level: g.overdue > 0 ? "urgent" : "clear",
      href: "/manager/overdue",
    },
    {
      id: "due48",
      title: `${dueIn48h} Due in 48h`,
      note: "Upcoming deadlines",
      level: dueIn48h > 0 ? "watch" : "clear",
      href: "/manager/open",
    },
    {
      id: "evidence",
      title: `${g.evidenceGaps} Evidence gaps`,
      note: "Protected cases missing proof",
      level: g.evidenceGaps > 0 ? "urgent" : "clear",
      href: "/manager/open",
    },
    {
      id: "unassigned",
      title: `${g.unassigned} Unassigned`,
      note: "Awaiting agent assignment",
      level: g.unassigned > 0 ? "watch" : "clear",
      href: "/manager/encoding",
    },
  ];

  // Most urgent first — this list is read top-down at stand-up.
  return alerts.sort((a, b) => ALERT_ORDER[a.level] - ALERT_ORDER[b.level]);
}

// ----- the cohort rollup shared by both tables ---------------------------

export interface CohortRow {
  won: number; //      Win bucket
  lost: number; //     Loss bucket
  settled: number; //  offer accepted / cancelled / retracted (subset of won)
  refunded: number; // EXCLUDED refunds — real money out, outside the win rate
  pending: number; //  still open, no decision
  unassigned: number; // open with no agent
  inWork: number; //   open, assigned, not yet submitted
  decided: number; //  won + lost (the win-rate denominator)
  total: number;
  answered: number; // submitted to the processor
  late: number; //     submitted late, or overdue and never submitted
  coverage: number | null; // answered ÷ total

  // Pre-chargeback deflection (card networks only — never PayPal).
  rdr: number; //             RDR auto-refunds
  alertsActioned: number; //  early alerts refunded inside the window
  alertsMissed: number; //    alerts that expired → fought as chargebacks
  deflected: number; //       rdr + alertsActioned, all EXCLUDED from the rate
  deflectionFees: number; //  EUR paid for alerts + RDR, missed ones included
  deflectedValue: number; //  EUR refunded away through deflection

  rate: WinRateResult;
}

export function rollup(cases: DisputeCase[], ref: Date): CohortRow {
  const rate = computeWinRate(cases);
  const answered = cases.filter((c) => c.submittedAt).length;
  const late = cases.filter(
    (c) =>
      isOverdue(c, ref) ||
      (c.submittedAt && c.deadline && new Date(c.submittedAt) > new Date(c.deadline)),
  ).length;

  const deflections = cases.filter((c) => c.deflection);

  return {
    won: rate.wins,
    lost: rate.losses,
    settled: cases.filter((c) => SETTLED.includes(c.outcome)).length,
    refunded: cases.filter((c) => REFUNDED.includes(c.outcome)).length,
    pending: cases.filter(isOpen).length,
    unassigned: cases.filter((c) => isOpen(c) && !c.agent).length,
    inWork: cases.filter((c) => isOpen(c) && c.agent && !c.submittedAt).length,
    decided: rate.decided,
    total: cases.length,
    answered,
    late,
    coverage: cases.length === 0 ? null : (answered / cases.length) * 100,

    rdr: deflections.filter((c) => c.deflection!.channel === "RDR").length,
    alertsActioned: deflections.filter(
      (c) => c.deflection!.channel === "Alert" && c.deflection!.actioned,
    ).length,
    alertsMissed: deflections.filter((c) => !c.deflection!.actioned).length,
    deflected: rate.deflected,
    deflectionFees: deflections.reduce((sum, c) => sum + c.deflection!.fee, 0),
    deflectedValue: cases
      .filter((c) => c.outcome === DEFLECTED_OUTCOME)
      .reduce((sum, c) => sum + c.amount, 0),

    rate,
  };
}

// ----- win rate by store --------------------------------------------------

export interface StoreRow extends CohortRow {
  store: string;
  processor: string;
}

export function byStore(cases: DisputeCase[], ref: Date): StoreRow[] {
  const stores = Array.from(new Set(cases.map((c) => c.store)));
  return stores
    .map((store) => {
      const scoped = cases.filter((c) => c.store === store);
      return {
        store,
        processor: scoped[0]?.processor ?? "—",
        ...rollup(scoped, ref),
      };
    })
    .sort((a, b) => b.total - a.total);
}

// ----- win rate by intake month ------------------------------------------

export interface MonthRow extends CohortRow {
  month: Date;
  label: string;
  param: string;
}

/** Trailing `count` intake months, newest first. */
export function byMonth(
  cases: DisputeCase[],
  ref: Date,
  count = 6,
): MonthRow[] {
  const rows: MonthRow[] = [];
  for (let i = 0; i < count; i++) {
    const month = shiftMonth(new Date(ref.getFullYear(), ref.getMonth(), 1), -i);
    const scoped = receivedIn(cases, month);
    if (scoped.length === 0) continue;
    rows.push({
      month,
      label: monthLabel(month),
      param: monthParam(month),
      ...rollup(scoped, ref),
    });
  }
  return rows;
}

// ----- locked rolling-window rate, kept visible next to the cohort rates --

export function rollingWindowRate(
  cases: DisputeCase[],
  ref: Date,
): WinRateResult {
  return computeWinRate(cases.filter((c) => inWindow(c, ref)));
}

/** "31 Aug" — for the sub-line on a headline card. */
export function shortDay(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
}

export function eur(n: number): string {
  if (n >= 1000) return `€${(n / 1000).toFixed(1)}k`;
  return `€${Math.round(n)}`;
}

export { bucketOf };

// KPI rollups derived from case rows — "agents log facts; the system computes
// metrics." Nothing here is hand-tracked.

import type { DisputeCase, Processor } from "./types";
import {
  bucketOf,
  computeWinRate,
  inWindow,
  targetFor,
  winRateForProcessor,
  type WinRateResult,
} from "./winrate";
import {
  reconcile,
  scoreAgent,
  inWindowResults,
  type AccuracyScore,
  type ProcessorRecord,
} from "./reconcile";

export interface AgentKpi {
  agent: string;
  winRate: WinRateResult;
  submissions: number; //     cases submitted in window
  onTime: number; //          submitted on/before deadline
  onTimeRate: number | null; // submission rate %
  openCount: number;
  overdueCount: number;
  casesPerDay: number | null; // throughput (submitted timestamps clustered)
}

export interface PipelineCounts {
  received: number;
  unassigned: number;
  inWork: number;
  submitted: number;
  won: number;
  lost: number;
}

// ----- Operations performance strip -----
export interface PerformanceStrip {
  winRate: number | null; //     refund-inclusive
  hardWinRate: number | null; // excl. PayPal absorbed
  slaRate: number | null; //     on-time submission %
  avgResponseHrs: number | null;
  dueIn48h: number;
}

function isSubmitted(c: DisputeCase): boolean {
  return c.submittedAt != null;
}

function isOverdue(c: DisputeCase, now: Date): boolean {
  if (!c.deadline || isSubmitted(c)) return false;
  return new Date(c.deadline) < now;
}

export function pipeline(cases: DisputeCase[]): PipelineCounts {
  const counts: PipelineCounts = {
    received: cases.length,
    unassigned: 0,
    inWork: 0,
    submitted: 0,
    won: 0,
    lost: 0,
  };
  for (const c of cases) {
    if (!c.agent) counts.unassigned++;
    if (!isSubmitted(c) && bucketOf(c.outcome) === "Excluded" && c.agent)
      counts.inWork++;
    if (isSubmitted(c)) counts.submitted++;
    if (c.outcome === "Won") counts.won++;
    if (c.outcome === "Lost") counts.lost++;
  }
  return counts;
}

export function performanceStrip(
  cases: DisputeCase[],
  now: Date,
): PerformanceStrip {
  // Blended win rate across all processors, each within its own window.
  const scoped = cases.filter((c) => inWindow(c, now));
  const wr = computeWinRate(scoped);

  // SLA = on-time submission rate among cases with a deadline.
  const withDeadline = cases.filter((c) => c.deadline && c.submittedAt);
  const onTime = withDeadline.filter(
    (c) => new Date(c.submittedAt!) <= new Date(c.deadline!),
  ).length;
  const slaRate =
    withDeadline.length === 0 ? null : (onTime / withDeadline.length) * 100;

  // Avg response = submitted - (deadline - level SLA)... we approximate as the
  // gap between first notification and submission where both exist.
  const responded = cases.filter((c) => c.submittedAt && c.decisionAt);
  const avgResponseHrs =
    responded.length === 0
      ? null
      : responded.reduce((sum, c) => {
          const s = new Date(c.submittedAt!).getTime();
          const d = new Date(c.decisionAt!).getTime();
          return sum + Math.abs(d - s) / 3_600_000;
        }, 0) / responded.length;

  const dueIn48h = cases.filter((c) => {
    if (!c.deadline || isSubmitted(c)) return false;
    const dl = new Date(c.deadline).getTime();
    const diff = dl - now.getTime();
    return diff >= 0 && diff <= 48 * 3_600_000;
  }).length;

  return {
    winRate: wr.winRate,
    hardWinRate: wr.hardWinRate,
    slaRate,
    avgResponseHrs,
    dueIn48h,
  };
}

export function agentKpi(
  cases: DisputeCase[],
  agent: string,
  now: Date,
): AgentKpi {
  const mine = cases.filter((c) => c.agent === agent);
  const inWin = mine.filter((c) => inWindow(c, now));
  const winRate = computeWinRate(inWin);

  const submissions = mine.filter((c) => c.submittedAt).length;
  const withDeadline = mine.filter((c) => c.deadline && c.submittedAt);
  const onTime = withDeadline.filter(
    (c) => new Date(c.submittedAt!) <= new Date(c.deadline!),
  ).length;

  const openCount = mine.filter((c) => c.outcome === "Open").length;
  const overdueCount = mine.filter((c) => isOverdue(c, now)).length;

  // Throughput: submissions per active day (distinct submission dates).
  const days = new Set(
    mine
      .filter((c) => c.submittedAt)
      .map((c) => c.submittedAt!.slice(0, 10)),
  ).size;
  const casesPerDay = days === 0 ? null : submissions / days;

  return {
    agent,
    winRate,
    submissions,
    onTime,
    onTimeRate:
      withDeadline.length === 0 ? null : (onTime / withDeadline.length) * 100,
    openCount,
    overdueCount,
    casesPerDay,
  };
}

export function managerRollup(cases: DisputeCase[], now: Date) {
  const processors: Processor[] = ["PayPal", "Whop", "Shopify"];
  return processors.map((p) => ({
    processor: p,
    target: targetFor(p),
    result: winRateForProcessor(cases, p, now),
  }));
}

export function agents(cases: DisputeCase[]): string[] {
  return Array.from(new Set(cases.map((c) => c.agent).filter(Boolean))).sort();
}

// Accuracy KPI for one agent: reconcile their in-window cases against processor
// truth, then score. This is the metric that makes a self-reported win rate
// trustworthy — a high win rate on a low-accuracy book is not a real win rate.
export function agentAccuracy(
  cases: DisputeCase[],
  truth: ProcessorRecord[],
  agent: string,
  now: Date,
): AccuracyScore {
  const mine = cases.filter((c) => c.agent === agent);
  const results = inWindowResults(reconcile(mine, truth), now);
  return scoreAgent(results);
}

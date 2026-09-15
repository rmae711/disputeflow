// The LOCKED win-rate definition. Do not "improve" the categories — they are
// the agreed standard and the tracker/QA/KPI docs all depend on them.
//
//   Win Rate = (Won + Cancelled + Offer accepted + Refunded-customer retracted)
//            ÷ (those + Lost + Full refund [gave up])
//            × 100
//
// Settlements count as WINS on purpose — settling is the strategy, so the metric
// must reward it. Report the refund-inclusive rate alongside the hard win rate;
// never show one without the other.

import type { DisputeCase, Outcome, Processor, WinBucket } from "./types";

const WIN_OUTCOMES: Outcome[] = [
  "Won",
  "Cancelled",
  "Offer accepted",
  "Refunded - customer retracted",
];

const LOSS_OUTCOMES: Outcome[] = ["Lost", "Full refund - gave up"];
// Everything else is EXCLUDED: Open, genuine cancellation, returned merchandise,
// and RDR / early-alert deflections. Adding "Deflected - auto-refund" to the
// EXCLUDED side does not move any existing case between buckets — a deflected
// dispute is resolved before anyone can work it, so it belongs with Open rather
// than with a loss the team actually conceded.
export const DEFLECTED_OUTCOME: Outcome = "Deflected - auto-refund";

export function bucketOf(outcome: Outcome): WinBucket {
  if (WIN_OUTCOMES.includes(outcome)) return "Win";
  if (LOSS_OUTCOMES.includes(outcome)) return "Loss";
  return "Excluded";
}

// Rolling window anchored on DECISION date, recalculated daily.
// PayPal = 30 days · Whop & Shopify = 60 days.
export function windowDays(processor: Processor): number {
  return processor === "PayPal" ? 30 : 60;
}

export function inWindow(c: DisputeCase, now: Date): boolean {
  if (!c.decisionAt) return false;
  const decided = new Date(c.decisionAt);
  if (decided > now) return false;
  const ageDays = (now.getTime() - decided.getTime()) / 86_400_000;
  return ageDays <= windowDays(c.processor);
}

export interface WinRateResult {
  wins: number;
  losses: number;
  decided: number; //          wins + losses (the denominator)
  winRate: number | null; //   refund-inclusive %, null when nothing decided
  hardWins: number; //         "Won" only
  hardWinRate: number | null; // Won ÷ (Won + Lost) — combat rate, excl. absorbed
  deflected: number; //        RDR / actioned-alert auto-refunds
  // The processor's own view: wins ÷ (wins + losses + deflected). A processor
  // dashboard counts an RDR auto-refund as a dispute resolved against the
  // merchant, so this is the number to quote when reconciling against PayPal's
  // or Whop's screen. It is NOT the KPI — the team never got to fight these.
  processorWinRate: number | null;
}

// Compute the win rate over a set of cases already filtered to the window/segment.
export function computeWinRate(cases: DisputeCase[]): WinRateResult {
  let wins = 0;
  let losses = 0;
  let hardWins = 0;
  let hardLosses = 0;
  let deflected = 0;

  for (const c of cases) {
    const bucket = bucketOf(c.outcome);
    if (bucket === "Win") wins++;
    else if (bucket === "Loss") losses++;

    if (c.outcome === "Won") hardWins++;
    else if (c.outcome === "Lost") hardLosses++;

    if (c.outcome === DEFLECTED_OUTCOME) deflected++;
  }

  const decided = wins + losses;
  const hardDecided = hardWins + hardLosses;
  const processorDecided = decided + deflected;

  return {
    wins,
    losses,
    decided,
    winRate: decided === 0 ? null : (wins / decided) * 100,
    hardWins,
    hardWinRate: hardDecided === 0 ? null : (hardWins / hardDecided) * 100,
    deflected,
    processorWinRate:
      processorDecided === 0 ? null : (wins / processorDecided) * 100,
  };
}

// Convenience: win rate for one processor as-of `now`, applying the rolling window.
export function winRateForProcessor(
  cases: DisputeCase[],
  processor: Processor,
  now: Date,
): WinRateResult {
  const scoped = cases.filter(
    (c) => c.processor === processor && inWindow(c, now),
  );
  return computeWinRate(scoped);
}

// Target lines from the KPI Standard.
export function targetFor(processor: Processor): number {
  return processor === "PayPal" ? 60 : 40;
}

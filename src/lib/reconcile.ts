// Phase 2 — reconciliation + accuracy KPI.
//
// Agents log their own cases (handling metadata is theirs to own), but the
// only gameable field is OUTCOME. The weekly processor sync returns the
// authoritative record from PayPal/Whop/Shopify; reconciliation matches the two
// and scores how closely each agent's log matches reality. That accuracy score
// is what makes a self-reported win rate trustworthy.
//
// Match key:  customer email  (works across all stores)
// Tiebreak:   case ref
// Authority:  processor data for OUTCOME + amount/store/date;
//             agent log for handling metadata (agent, notes, ladder, timestamps).

import type { DisputeCase, Outcome, Processor } from "./types";
import { bucketOf, inWindow } from "./winrate";

// One authoritative record from a processor's dispute export.
export interface ProcessorRecord {
  customerEmail: string;
  caseRef: string;
  processor: Processor;
  outcome: Outcome; //   authoritative
  amount: number;
  store: string;
  decisionAt: string | null;
}

export type MatchStatus =
  | "matched" //   agent case ↔ processor record
  | "phantom" //   agent logged it, processor has no such record (existence fail)
  | "missing"; //  processor has it, agent never logged it (coverage gap)

export interface FieldChecks {
  outcomeBucket: boolean; // same Win/Loss/Excluded bucket — the one that moves win rate
  outcomeExact: boolean; //  identical outcome label
  amount: boolean;
  store: boolean;
  decisionDate: boolean; //  within ±2 days
}

export interface ReconResult {
  status: MatchStatus;
  agentCase?: DisputeCase;
  processor?: ProcessorRecord;
  checks?: FieldChecks;
}

const DAY = 86_400_000;

function sameDayish(a: string | null, b: string | null): boolean {
  if (!a || !b) return a === b;
  return Math.abs(new Date(a).getTime() - new Date(b).getTime()) <= 2 * DAY;
}

// An agent case is "reportable" to reconciliation once it carries a decision —
// that's when the agent has asserted an outcome the processor can confirm.
function isReportable(c: DisputeCase): boolean {
  return c.decisionAt != null && bucketOf(c.outcome) !== "Excluded";
}

export function reconcile(
  cases: DisputeCase[],
  truth: ProcessorRecord[],
): ReconResult[] {
  const results: ReconResult[] = [];

  // Index processor records by processor + email for the join.
  const byKey = new Map<string, ProcessorRecord[]>();
  for (const r of truth) {
    const k = `${r.processor}::${r.customerEmail.toLowerCase()}`;
    (byKey.get(k) ?? byKey.set(k, []).get(k)!).push(r);
  }
  const usedTruth = new Set<ProcessorRecord>();

  for (const c of cases) {
    if (!isReportable(c)) continue;
    const k = `${c.processor}::${c.customerEmail.toLowerCase()}`;
    const candidates = (byKey.get(k) ?? []).filter((r) => !usedTruth.has(r));

    if (candidates.length === 0) {
      results.push({ status: "phantom", agentCase: c });
      continue;
    }
    // Tiebreak on exact case ref, else take the first free candidate.
    const match =
      candidates.find((r) => r.caseRef === c.caseRef) ?? candidates[0];
    usedTruth.add(match);

    results.push({
      status: "matched",
      agentCase: c,
      processor: match,
      checks: {
        outcomeBucket: bucketOf(c.outcome) === bucketOf(match.outcome),
        outcomeExact: c.outcome === match.outcome,
        amount: Math.abs(c.amount - match.amount) < 0.01,
        store: c.store === match.store,
        decisionDate: sameDayish(c.decisionAt, match.decisionAt),
      },
    });
  }

  // Any processor record never matched = coverage gap (agent didn't log it).
  for (const r of truth) {
    if (!usedTruth.has(r)) results.push({ status: "missing", processor: r });
  }

  return results;
}

// ---- Accuracy KPI ----

export interface AccuracyScore {
  reported: number; //     reportable agent cases considered
  matched: number;
  phantom: number;
  existenceRate: number | null; // matched / (matched + phantom)
  outcomeAgreement: number | null; // outcome-bucket matches / matched
  fieldAccuracy: number | null; //  avg of amount/store/date matches / matched
  composite: number | null; //      weighted overall accuracy (0–100)
}

function ratio(n: number, d: number): number | null {
  return d === 0 ? null : n / d;
}

// Composite weights: outcome agreement dominates (it's the trust-critical field),
// then existence (are logged cases real), then the softer metadata fields.
const W_OUTCOME = 0.55;
const W_EXISTENCE = 0.25;
const W_FIELDS = 0.2;

export function scoreAgent(results: ReconResult[]): AccuracyScore {
  const mine = results.filter(
    (r) => r.status !== "missing", // missing can't be attributed to one agent
  );
  const matchedR = mine.filter((r) => r.status === "matched");
  const matched = matchedR.length;
  const phantom = mine.filter((r) => r.status === "phantom").length;
  const reported = matched + phantom;

  const outcomeMatches = matchedR.filter((r) => r.checks!.outcomeBucket).length;
  const fieldMatches = matchedR.reduce((sum, r) => {
    const c = r.checks!;
    return sum + [c.amount, c.store, c.decisionDate].filter(Boolean).length / 3;
  }, 0);

  const existenceRate = ratio(matched, reported);
  const outcomeAgreement = ratio(outcomeMatches, matched);
  const fieldAccuracy = ratio(fieldMatches, matched);

  let composite: number | null = null;
  if (existenceRate != null) {
    // outcome/field are null when nothing matched — fall back to 0 for those
    // weights so a book full of phantoms scores near-zero, not "no data".
    const o = outcomeAgreement ?? 0;
    const f = fieldAccuracy ?? 0;
    composite =
      (W_OUTCOME * o + W_EXISTENCE * existenceRate + W_FIELDS * f) * 100;
  }

  return {
    reported,
    matched,
    phantom,
    existenceRate: existenceRate == null ? null : existenceRate * 100,
    outcomeAgreement: outcomeAgreement == null ? null : outcomeAgreement * 100,
    fieldAccuracy: fieldAccuracy == null ? null : fieldAccuracy * 100,
    composite,
  };
}

export interface ReconSummary {
  reportedAgentCases: number;
  processorRecords: number;
  matched: number;
  phantom: number;
  missing: number;
  coverage: number | null; //          matched / (matched + missing)
  outcomeAgreement: number | null; //  bucket matches / matched
  outcomeFlips: number; //             matched cases where the bucket disagrees
}

export function summarize(
  results: ReconResult[],
  truthCount: number,
): ReconSummary {
  const matchedR = results.filter((r) => r.status === "matched");
  const matched = matchedR.length;
  const phantom = results.filter((r) => r.status === "phantom").length;
  const missing = results.filter((r) => r.status === "missing").length;
  const agree = matchedR.filter((r) => r.checks!.outcomeBucket).length;

  const coverage = ratio(matched, matched + missing);
  return {
    reportedAgentCases: matched + phantom,
    processorRecords: truthCount,
    matched,
    phantom,
    missing,
    coverage: coverage == null ? null : coverage * 100, // 0–100 like the rest
    outcomeAgreement: matched === 0 ? null : (agree / matched) * 100,
    outcomeFlips: matched - agree,
  };
}

// Restrict a reconciliation set to results whose agent case is in-window — so
// the accuracy KPI lines up with the win-rate window it validates.
export function inWindowResults(
  results: ReconResult[],
  now: Date,
): ReconResult[] {
  return results.filter((r) =>
    r.agentCase ? inWindow(r.agentCase, now) : true,
  );
}

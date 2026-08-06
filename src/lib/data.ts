// Seed dataset — stands in for the Supabase-backed case store until the
// processor sync is wired. Generated deterministically and anchored to "now"
// so the rolling windows are always populated.
//
// Validation baseline (from the real ~694-row tracker): PayPal win rate in
// window = 63.9% (85 wins / 133 decided). This generator reproduces that.

import type {
  CaseType,
  DisputeCase,
  DisputeLevel,
  Outcome,
  Processor,
} from "./types";

// tiny deterministic LCG so the dataset is stable across renders
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

const PAYPAL_STORES = ["Leon Boutique", "Lornas Botique", "Mode Van Dijk"];
const WHOP_STORES = ["JenniferJohn – Charleston", "Jesse London", "Tracy London"];
const SHOPIFY_STORES = ["Elle Zurich", "Freya Kobenhavn", "Harper & Bennett"];
const AGENTS = ["Mikee", "Antonia", "Eireen", "Adj"];

const WIN_OUTCOMES: Outcome[] = [
  "Won",
  "Offer accepted",
  "Cancelled",
  "Refunded - customer retracted",
];
const LOSS_OUTCOMES: Outcome[] = ["Lost", "Full refund - gave up"];
const EXCLUDED_OUTCOMES: Outcome[] = [
  "Open",
  "Refund - genuine cancellation",
  "Refunded - returned merchandise",
];
const CASE_TYPES: CaseType[] = ["INAD", "INR", "CNP", "Unauthorized"];

function iso(now: Date, daysAgo: number, hour = 10): string {
  const d = new Date(now);
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

interface Spec {
  processor: Processor;
  stores: string[];
  wins: number;
  losses: number;
  excluded: number;
  outOfWindow: number; // decided but aged past the window
  maxWindowDays: number;
}

export function buildCases(now: Date): DisputeCase[] {
  const rand = lcg(20260520); // fixed seed → stable ordering
  const cases: DisputeCase[] = [];
  let n = 0;

  const pick = <T>(arr: T[]) => arr[Math.floor(rand() * arr.length)];

  const push = (
    processor: Processor,
    store: string,
    outcome: Outcome,
    decisionDaysAgo: number | null,
    opts: { submitted?: boolean; deadlineDaysAhead?: number | null } = {},
  ) => {
    n++;
    const caseType = pick(CASE_TYPES);
    const level: DisputeLevel =
      outcome === "Open" ? (rand() > 0.5 ? "Inquiry" : "Claim") : "Claim";
    const submitted =
      opts.submitted !== undefined
        ? opts.submitted
        : outcome !== "Open"
          ? true
          : rand() > 0.4;
    const submittedDaysAgo =
      decisionDaysAgo != null ? decisionDaysAgo + 1 + Math.floor(rand() * 3) : 2;
    cases.push({
      id: `C${String(n).padStart(4, "0")}`,
      customerEmail: `buyer${n}@example.com`,
      caseRef: `${processor.slice(0, 2).toUpperCase()}-${1000 + n}`,
      submittedAt: submitted ? iso(now, submittedDaysAgo, 9 + (n % 8)) : null,
      decisionAt: decisionDaysAgo != null ? iso(now, decisionDaysAgo) : null,
      store,
      agent: pick(AGENTS),
      processor,
      outcome,
      amount: 30 + Math.floor(rand() * 170),
      caseType,
      level,
      firstNotificationEmail: rand() > 0.5,
      deadline:
        opts.deadlineDaysAhead == null
          ? null
          : iso(now, -opts.deadlineDaysAhead, 17),
    });
  };

  const specs: Spec[] = [
    {
      processor: "PayPal",
      stores: PAYPAL_STORES,
      wins: 85,
      losses: 48,
      excluded: 26,
      outOfWindow: 44,
      maxWindowDays: 29,
    },
    {
      processor: "Whop",
      stores: WHOP_STORES,
      wins: 11,
      losses: 13,
      excluded: 8,
      outOfWindow: 10,
      maxWindowDays: 58,
    },
    {
      processor: "Shopify",
      stores: SHOPIFY_STORES,
      wins: 5,
      losses: 7,
      excluded: 4,
      outOfWindow: 5,
      maxWindowDays: 58,
    },
  ];

  for (const spec of specs) {
    for (let i = 0; i < spec.wins; i++)
      push(spec.processor, pick(spec.stores), WIN_OUTCOMES[i % 4], 1 + (i % spec.maxWindowDays));
    for (let i = 0; i < spec.losses; i++)
      push(spec.processor, pick(spec.stores), LOSS_OUTCOMES[i % 2], 1 + (i % spec.maxWindowDays));
    for (let i = 0; i < spec.excluded; i++) {
      const oc = EXCLUDED_OUTCOMES[i % 3];
      // Open cases carry a live deadline so the queue/deadlines views populate.
      push(
        spec.processor,
        pick(spec.stores),
        oc,
        oc === "Open" ? null : 1 + (i % spec.maxWindowDays),
        oc === "Open"
          ? { submitted: false, deadlineDaysAhead: (i % 5) - 1 } // some due soon / overdue
          : {},
      );
    }
    for (let i = 0; i < spec.outOfWindow; i++)
      push(
        spec.processor,
        pick(spec.stores),
        i % 2 === 0 ? "Won" : "Lost",
        spec.maxWindowDays + 6 + (i % 40),
      );
  }

  return cases;
}

// Single in-memory instance for the app. Regenerated per server start.
let _cache: { cases: DisputeCase[]; day: string } | null = null;

export function getCases(): DisputeCase[] {
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  if (!_cache || _cache.day !== day) {
    _cache = { cases: buildCases(now), day };
  }
  return _cache.cases;
}

export function now(): Date {
  return new Date();
}

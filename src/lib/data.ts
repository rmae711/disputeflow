// Seed dataset — stands in for the Supabase-backed case store until the
// processor sync is wired. Generated deterministically and anchored to "now"
// so the rolling windows are always populated.
//
// Validation baseline (from the real ~694-row tracker): PayPal win rate in
// window = 63.9% (85 wins / 133 decided). This generator reproduces that.

import type {
  CaseType,
  Deflection,
  DeflectionChannel,
  DisputeCase,
  DisputeLevel,
  InrEvidence,
  Outcome,
  Processor,
  RdrRule,
  RefundRequest,
  UnauthorizedEvidence,
} from "./types";
import type { ProcessorRecord } from "./reconcile";
import { bucketOf } from "./winrate";
import { SEED_RULES } from "./rules";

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
const DEFLECTED: Outcome = "Deflected - auto-refund";
// Ladder rungs, for the partial refunds an accepted offer produces.
const LADDER = [30, 35, 40, 50];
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
  // Pre-chargeback deflection. RDR and CDRN alerts are card-network programmes,
  // so they fire on Whop and Shopify Payments — never on PayPal, whose disputes
  // run through PayPal's own system. Deflected cases are EXCLUDED outcomes, so
  // adding them leaves every win-rate denominator exactly where it was.
  rdr: number; //        RDR auto-refunds inside the window
  alerts: number; //     early alerts actioned in time, inside the window
  rdrAged: number; //    deflections aged past the window (populate older months)
  alertsMissed: number; // alerts that expired — attached to cases already fought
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
    opts: {
      submitted?: boolean;
      deadlineDaysAhead?: number | null;
      deflect?: DeflectionChannel;
      rule?: RdrRule;
    } = {},
  ) => {
    n++;
    // An RDR firing is shaped by the rule that fired it — the case has to
    // genuinely qualify, or the deflection log shows a low-value rule against a
    // €200 order and the rules screen scores itself on fiction.
    const caseType = opts.rule?.scope.caseTypes?.length
      ? pick(opts.rule.scope.caseTypes)
      : pick(CASE_TYPES);
    const lo = opts.rule?.scope.minAmount ?? 30;
    const hi = opts.rule?.scope.maxAmount ?? 200;
    const amount = lo + Math.floor(rand() * Math.max(1, hi - lo));
    const level: DisputeLevel =
      outcome === "Open" ? (rand() > 0.5 ? "Inquiry" : "Claim") : "Claim";
    const submitted = opts.deflect
      ? false // never worked, so never submitted
      : opts.submitted !== undefined
        ? opts.submitted
        : outcome !== "Open"
          ? true
          : rand() > 0.4;
    // Live cases landed inside the last fortnight; a decided case was notified
    // a few days before the agent submitted it.
    const liveReceivedDaysAgo = Math.floor(rand() * 10);
    const submittedDaysAgo =
      decisionDaysAgo != null
        ? decisionDaysAgo + 1 + Math.floor(rand() * 3)
        : Math.floor(rand() * (liveReceivedDaysAgo + 1)); // some land today
    const orderDaysAgo =
      (decisionDaysAgo ?? 5) + 10 + Math.floor(rand() * 20);
    const receivedDaysAgo =
      decisionDaysAgo != null
        ? Math.min(
            orderDaysAgo - 1,
            submittedDaysAgo + 1 + Math.floor(rand() * 5),
          )
        : liveReceivedDaysAgo;

    // A dispute arrives unowned and is assigned out of the encoding queue, so
    // part of the live book is always still awaiting an agent.
    const owner = pick(AGENTS);
    const agent = outcome === "Open" && rand() < 0.35 ? "" : owner;

    // A deflected dispute is resolved by the network before anyone works it, so
    // it carries no agent, no submission and no deadline — only the fee.
    const deflection: Deflection | undefined = opts.deflect
      ? {
          channel: opts.deflect,
          alertedAt: iso(now, receivedDaysAgo, 7),
          refundedAt:
            decisionDaysAgo != null ? iso(now, decisionDaysAgo) : undefined,
          fee:
            opts.deflect === "RDR"
              ? (opts.rule?.feePerFire ?? 30)
              : 18 + Math.floor(rand() * 22),
          ruleId: opts.deflect === "RDR" ? opts.rule?.id : undefined,
          actioned: true,
        }
      : undefined;

    // INR cases carry proof-of-delivery evidence, with deliberate gaps so the
    // phase-3 generator has both complete and incomplete cases to work from.
    let evidence: InrEvidence | undefined;
    if (caseType === "INR") {
      const completeness = rand(); // 0..1
      const shippedDaysAgo = orderDaysAgo - 2;
      const deliveredDaysAgo = shippedDaysAgo - (3 + Math.floor(rand() * 5));
      evidence = {
        trackingNumber:
          completeness > 0.15
            ? `GF${processor.slice(0, 1)}${100000 + n}`
            : undefined,
        carrier: completeness > 0.1 ? "GoFo" : undefined,
        shippedAt: completeness > 0.25 ? iso(now, shippedDaysAgo) : undefined,
        deliveredAt:
          completeness > 0.3 ? iso(now, deliveredDaysAgo) : undefined,
        deliveryAddress:
          completeness > 0.4
            ? `${100 + (n % 800)} High Street, ${store.split(" ")[0]} region`
            : undefined,
        addressMatch: completeness > 0.5,
        buyerConfirmation:
          completeness > 0.7
            ? {
                date: iso(now, Math.max(1, deliveredDaysAgo - 2)),
                quote: "the parcel arrived but I want to return it",
              }
            : undefined,
      };
    }

    // Unauthorized cases carry gateway authentication evidence + Klaviyo opens,
    // again with deliberate gaps for the phase-4 generator.
    let unauthEvidence: UnauthorizedEvidence | undefined;
    if (caseType === "Unauthorized") {
      const q = rand();
      const opens: { campaign: string; openedAt: string }[] = [];
      if (q > 0.45) {
        opens.push({
          campaign: "Order confirmation",
          openedAt: iso(now, orderDaysAgo - 1, 12),
        });
        if (q > 0.7)
          opens.push({
            campaign: "Shipping update",
            openedAt: iso(now, orderDaysAgo - 3, 15),
          });
      }
      unauthEvidence = {
        paymentId: q > 0.12 ? `PAYID-${processor.slice(0, 2).toUpperCase()}${200000 + n}` : undefined,
        authKey: q > 0.18 ? `A${(700000 + n).toString(36).toUpperCase()}` : undefined,
        accountStatus: q > 0.3 ? "good standing" : undefined,
        avsMatch: q > 0.35,
        shippedToAccountAddress: q > 0.4,
        klaviyoOpens: opens.length ? opens : undefined,
      };
    }

    // Resolutions that owe the buyer money produce a refund request, which the
    // Refund Queue clears when the payout actually leaves. Deflections are
    // auto-refunded by the network, so they never join the queue.
    let refund: RefundRequest | undefined;
    if (!opts.deflect) {
      const partial = outcome === "Offer accepted";
      const full =
        outcome === "Full refund - gave up" ||
        outcome === "Refund - genuine cancellation" ||
        outcome === "Refunded - returned merchandise";
      if (partial || full) {
        const percent = partial ? LADDER[n % LADDER.length] : undefined;
        const requestedDaysAgo = decisionDaysAgo ?? 1;
        refund = {
          kind: partial ? "partial" : "full",
          amount: partial
            ? Math.round((amount * (percent as number)) / 100)
            : amount,
          percent,
          requestedAt: iso(now, requestedDaysAgo, 16),
          // Most payouts have cleared; the recent tail is what the queue works.
          paidAt:
            requestedDaysAgo > 3 || rand() > 0.45
              ? iso(now, Math.max(0, requestedDaysAgo - 2), 11)
              : undefined,
          requestedBy: agent || owner,
        };
      }
    }

    cases.push({
      id: `C${String(n).padStart(4, "0")}`,
      customerEmail: `buyer${n}@example.com`,
      caseRef: `${processor.slice(0, 2).toUpperCase()}-${1000 + n}`,
      receivedAt: iso(now, receivedDaysAgo, 8),
      submittedAt: submitted ? iso(now, submittedDaysAgo, 9 + (n % 8)) : null,
      decisionAt: decisionDaysAgo != null ? iso(now, decisionDaysAgo) : null,
      store,
      agent: opts.deflect ? "" : agent,
      processor,
      outcome,
      amount,
      caseType,
      level,
      firstNotificationEmail: rand() > 0.5,
      deadline:
        opts.deadlineDaysAhead == null
          ? null
          : iso(now, -opts.deadlineDaysAhead, 17),
      orderDate: iso(now, orderDaysAgo),
      deflection,
      refund,
      evidence,
      unauthEvidence,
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
      rdr: 0, //  PayPal disputes never touch the card-network programmes
      alerts: 0,
      rdrAged: 0,
      alertsMissed: 0,
    },
    {
      processor: "Whop",
      stores: WHOP_STORES,
      wins: 11,
      losses: 13,
      excluded: 8,
      // Aged decided cases. They sit outside the rolling window so they move no
      // reported win rate, but they are what gives the RDR rules screen enough
      // fought comparables to judge a rule's scope against.
      outOfWindow: 64,
      maxWindowDays: 58,
      rdr: 9,
      alerts: 6,
      rdrAged: 7,
      alertsMissed: 3,
    },
    {
      processor: "Shopify",
      stores: SHOPIFY_STORES,
      wins: 5,
      losses: 7,
      excluded: 4,
      outOfWindow: 36,
      maxWindowDays: 58,
      rdr: 4,
      alerts: 3,
      rdrAged: 3,
      alertsMissed: 2,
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
      // Submission is left to the per-case roll: some are still in work, some
      // are already submitted and waiting on the processor's decision.
      push(
        spec.processor,
        pick(spec.stores),
        oc,
        oc === "Open" ? null : 1 + (i % spec.maxWindowDays),
        oc === "Open"
          ? { deadlineDaysAhead: (i % 5) - 1 } // some due soon / overdue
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

    // Deflections. These are EXCLUDED outcomes, so they add volume and cost
    // without touching a single win-rate denominator.
    // Each RDR firing is attributed to an active rule for this processor, and
    // the case is generated to match that rule's scope.
    const rules = SEED_RULES.filter(
      (r) => r.processor === spec.processor && r.status === "active",
    );
    const ruleAt = (i: number) => rules[i % rules.length];
    const ruleStore = (r: (typeof rules)[number]) =>
      r?.scope.stores?.length ? pick(r.scope.stores) : pick(spec.stores);

    for (let i = 0; i < spec.rdr; i++) {
      const rule = ruleAt(i);
      push(spec.processor, ruleStore(rule), DEFLECTED, 1 + (i % spec.maxWindowDays), {
        deflect: "RDR",
        rule,
      });
    }
    for (let i = 0; i < spec.alerts; i++)
      push(spec.processor, pick(spec.stores), DEFLECTED, 1 + (i % spec.maxWindowDays), {
        deflect: "Alert",
      });
    for (let i = 0; i < spec.rdrAged; i++) {
      const channel: DeflectionChannel = i % 3 === 0 ? "Alert" : "RDR";
      const rule = channel === "RDR" ? ruleAt(i) : undefined;
      push(
        spec.processor,
        rule ? ruleStore(rule) : pick(spec.stores),
        DEFLECTED,
        spec.maxWindowDays + 4 + (i % 45),
        { deflect: channel, rule },
      );
    }
  }

  // Missed alerts. The window expired, the dispute became a real chargeback and
  // was fought like any other — so these attach to cases that ALREADY exist
  // rather than adding new ones, which is what keeps every outcome count (and
  // therefore every win rate) identical to what it was before RDR was tracked.
  // The fee was charged anyway; that is the whole cost of missing one.
  for (const spec of specs) {
    let remaining = spec.alertsMissed;
    if (remaining === 0) continue;
    const candidates = cases.filter(
      (c) =>
        c.processor === spec.processor &&
        !c.deflection &&
        c.decisionAt != null &&
        (bucketOf(c.outcome) === "Win" || bucketOf(c.outcome) === "Loss"),
    );
    // Stride across the whole candidate list rather than walking from the
    // front — the generator emits wins before losses, so taking the first few
    // would make every missed alert look like a case the team went on to win.
    const stride = Math.max(1, Math.floor(candidates.length / remaining));
    for (let i = 0; i < candidates.length && remaining > 0; i += stride) {
      const c = candidates[i];
      const alerted = new Date(c.receivedAt);
      alerted.setDate(alerted.getDate() - 2);
      c.deflection = {
        channel: "Alert",
        alertedAt: alerted.toISOString(),
        fee: 18 + Math.floor(rand() * 22),
        actioned: false, // window expired → it became a chargeback
      };
      remaining--;
    }
  }

  return cases;
}

// Processor truth — what the weekly PayPal/Whop/Shopify sync returns. Derived
// from the agent-logged cases with deliberate discrepancies so reconciliation
// has something to catch:
//   ~7% outcome flips  (agent's outcome disagrees with the processor)
//   ~4% field drift    (amount / store / decision date off)
//   ~4% phantoms       (agent logged it, processor has no record → dropped here)
//   + extra records with no agent log → coverage gaps (missing)
export function buildProcessorTruth(cases: DisputeCase[]): ProcessorRecord[] {
  const rand = lcg(773311); // distinct stream from the case generator
  const truth: ProcessorRecord[] = [];
  const flip = (o: Outcome): Outcome =>
    WIN_OUTCOMES.includes(o) ? "Lost" : "Won";

  let extras = 0;
  for (const c of cases) {
    // Only decided, non-excluded cases have a processor decision to confirm.
    if (!c.decisionAt) continue;
    if (EXCLUDED_OUTCOMES.includes(c.outcome)) continue;
    // Deflections are the network's own automatic refunds — there is no agent
    // assertion to confirm and nothing for an agent to have logged, so they stay
    // out of the reconciliation feed rather than reading as a coverage gap.
    if (c.outcome === DEFLECTED) continue;

    const roll = rand();
    if (roll < 0.04) continue; // phantom: no processor record at all

    let outcome = c.outcome;
    let amount = c.amount;
    let store = c.store;
    let decisionAt = c.decisionAt;

    if (roll < 0.11) {
      outcome = flip(c.outcome); // outcome flip (~7%)
    } else if (roll < 0.15) {
      // field drift (~4%)
      if (rand() > 0.5) amount = c.amount + 5;
      else decisionAt = iso(new Date(c.decisionAt), -4); // 4 days off
    }

    truth.push({
      customerEmail: c.customerEmail,
      caseRef: c.caseRef,
      processor: c.processor,
      outcome,
      amount,
      store,
      decisionAt,
    });

    // Occasionally the processor shows a dispute the agent never logged.
    if (rand() < 0.05) {
      extras++;
      truth.push({
        customerEmail: `unlogged${extras}@example.com`,
        caseRef: `${c.processor.slice(0, 2).toUpperCase()}-X${extras}`,
        processor: c.processor,
        outcome: rand() > 0.5 ? "Won" : "Lost",
        amount: 30 + Math.floor(rand() * 170),
        store: c.store,
        decisionAt: c.decisionAt,
      });
    }
  }

  return truth;
}

// Single in-memory instance for the app. Regenerated per server start.
let _cache: {
  cases: DisputeCase[];
  truth: ProcessorRecord[];
  day: string;
} | null = null;

function ensure() {
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  if (!_cache || _cache.day !== day) {
    const cases = buildCases(now);
    _cache = { cases, truth: buildProcessorTruth(cases), day };
  }
  return _cache;
}

export function getCases(): DisputeCase[] {
  return ensure().cases;
}

export function getProcessorTruth(): ProcessorRecord[] {
  return ensure().truth;
}

export function getCaseById(id: string): DisputeCase | undefined {
  return ensure().cases.find((c) => c.id === id || c.caseRef === id);
}

export function now(): Date {
  return new Date();
}

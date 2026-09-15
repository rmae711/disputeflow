// RDR rule registry.
//
// RDR only fires where a rule says it should, so this list is the switch that
// decides which disputes are bought off automatically and which ones the team
// gets to fight. A rule that is drawn too wide quietly auto-refunds cases the
// team would have won — it does not show up as a loss, it shows up as volume
// that never reached anyone. Measuring that is the point of this module:
// `ruleImpact` scores every rule against the cases matching the same profile
// that WERE fought, so a rule can be judged on what it gives away rather than
// on how much it fires.
//
// Rules are read from and written to the `rdr_rules` table when SUPABASE_URL
// and SUPABASE_SERVICE_ROLE_KEY are set, so edits persist across restarts and
// across instances. Without those variables the module falls back to the
// in-memory seed, which keeps the app runnable in a checkout with no
// credentials — `isPersistent()` says which mode is live, and the page states
// it rather than letting anyone assume an edit was saved.

import type { CaseType, DisputeCase, Processor, RdrRule } from "./types";
import { computeWinRate, targetFor, type WinRateResult } from "./winrate";
import {
  fetchRules,
  isPersistent,
  persistDelete,
  persistRule,
  persistStatus,
  rulesClient,
} from "./rulesRepo";

export { isPersistent };

// Seed rules — the standing configuration the deflection history was generated
// from. Frozen: editing a rule must not rewrite what already fired.
export const SEED_RULES: readonly RdrRule[] = [
  {
    id: "RDR-LOW-VALUE",
    name: "Low-value auto-resolve",
    processor: "Whop",
    scope: { maxAmount: 60 },
    feePerFire: 30,
    status: "active",
    priority: 10,
    note: "Fighting a €40 dispute costs more in handling time than the order is worth.",
    createdBy: "Mae",
    updatedAt: "2026-06-24",
  },
  {
    id: "RDR-INAD-MID",
    name: "INAD under €120",
    processor: "Whop",
    scope: { caseTypes: ["INAD"], maxAmount: 120 },
    feePerFire: 30,
    status: "active",
    priority: 20,
    note: "INAD carries no Seller Protection and usually ends in a partial refund anyway.",
    createdBy: "Mae",
    updatedAt: "2026-07-02",
  },
  {
    id: "RDR-CNP",
    name: "CNP quick close",
    processor: "Shopify",
    scope: { caseTypes: ["CNP"], maxAmount: 150 },
    feePerFire: 30,
    status: "active",
    priority: 10,
    note: "Only where a refund was genuinely promised — check the thread before widening this.",
    createdBy: "Mae",
    updatedAt: "2026-07-14",
  },
  {
    id: "RDR-FREYA",
    name: "Freya Kobenhavn containment",
    processor: "Shopify",
    scope: { stores: ["Freya Kobenhavn"], maxAmount: 90 },
    feePerFire: 30,
    monthlyCap: 25,
    status: "active",
    priority: 5,
    note: "Dispute-rate containment while the store sits in the yellow band.",
    createdBy: "Mae",
    updatedAt: "2026-08-03",
  },
  {
    id: "RDR-UNAUTH",
    name: "Unauthorized blanket",
    processor: "Whop",
    scope: { caseTypes: ["Unauthorized"], maxAmount: 250 },
    feePerFire: 30,
    status: "paused",
    priority: 30,
    note: "Paused — Unauthorized is Seller-Protection covered and we win it on gateway data plus Klaviyo opens. Auto-refunding it was giving away winnable cases.",
    createdBy: "Mae",
    updatedAt: "2026-08-19",
  },
] as const;

let _fallback: RdrRule[] | null = null;

/** In-memory copy of the seed, used only when Supabase is not configured. */
function ensure(): RdrRule[] {
  if (!_fallback) {
    _fallback = SEED_RULES.map((r) => ({ ...r, scope: { ...r.scope } }));
  }
  return _fallback;
}

function byPriority(a: RdrRule, b: RdrRule): number {
  return a.priority - b.priority || a.name.localeCompare(b.name);
}

export async function getRules(): Promise<RdrRule[]> {
  const client = rulesClient();
  if (client) return (await fetchRules(client)).sort(byPriority);
  return ensure().slice().sort(byPriority);
}

export async function getRule(id: string): Promise<RdrRule | undefined> {
  return (await getRules()).find((r) => r.id === id);
}

/** Rules that can actually fire, in the order they are evaluated. */
export async function activeRules(processor?: Processor): Promise<RdrRule[]> {
  return (await getRules()).filter(
    (r) => r.status === "active" && (!processor || r.processor === processor),
  );
}

export async function setRuleStatus(
  id: string,
  status: RdrRule["status"],
): Promise<boolean> {
  const client = rulesClient();
  if (client) {
    await persistStatus(client, id, status);
    return true;
  }
  const rule = ensure().find((r) => r.id === id);
  if (!rule) return false;
  rule.status = status;
  rule.updatedAt = new Date().toISOString().slice(0, 10);
  return true;
}

export async function deleteRule(id: string): Promise<boolean> {
  const client = rulesClient();
  if (client) {
    await persistDelete(client, id);
    return true;
  }
  const rules = ensure();
  const i = rules.findIndex((r) => r.id === id);
  if (i === -1) return false;
  rules.splice(i, 1);
  return true;
}

export interface RuleInput {
  id?: string;
  name: string;
  processor: Processor;
  stores: string[];
  caseTypes: CaseType[];
  minAmount?: number;
  maxAmount?: number;
  feePerFire: number;
  monthlyCap?: number;
  priority: number;
  status: RdrRule["status"];
  note?: string;
  createdBy: string;
}

function slugId(name: string, taken: Set<string>): string {
  const base =
    name
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 24) || "RULE";
  let id = `RDR-${base}`;
  let n = 2;
  while (taken.has(id)) id = `RDR-${base}-${n++}`;
  return id;
}

export async function upsertRule(input: RuleInput): Promise<RdrRule> {
  const scope = {
    stores: input.stores.length ? input.stores : undefined,
    caseTypes: input.caseTypes.length ? input.caseTypes : undefined,
    minAmount: input.minAmount,
    maxAmount: input.maxAmount,
  };

  const client = rulesClient();
  if (client) {
    const existingRules = await getRules();
    const id =
      input.id ?? slugId(input.name, new Set(existingRules.map((r) => r.id)));
    await persistRule(client, input, id);
    const saved = (await getRules()).find((r) => r.id === id);
    if (!saved) throw new Error("rule did not come back after save");
    return saved;
  }

  const existing = input.id ? ensure().find((r) => r.id === input.id) : undefined;

  if (existing) {
    Object.assign(existing, {
      name: input.name,
      processor: input.processor,
      scope,
      feePerFire: input.feePerFire,
      monthlyCap: input.monthlyCap,
      priority: input.priority,
      status: input.status,
      note: input.note,
      updatedAt: new Date().toISOString().slice(0, 10),
    });
    return existing;
  }

  const rule: RdrRule = {
    id: slugId(input.name, new Set(ensure().map((r) => r.id))),
    name: input.name,
    processor: input.processor,
    scope,
    feePerFire: input.feePerFire,
    monthlyCap: input.monthlyCap,
    status: input.status,
    priority: input.priority,
    note: input.note,
    createdBy: input.createdBy,
    updatedAt: new Date().toISOString().slice(0, 10),
  };
  ensure().push(rule);
  return rule;
}

// ----- matching + impact --------------------------------------------------

/** Would this rule fire on this case? Status is deliberately not considered. */
export function matchesRule(rule: RdrRule, c: DisputeCase): boolean {
  if (c.processor !== rule.processor) return false;
  const s = rule.scope;
  if (s.stores?.length && !s.stores.includes(c.store)) return false;
  if (s.caseTypes?.length && !s.caseTypes.includes(c.caseType)) return false;
  if (s.maxAmount != null && c.amount > s.maxAmount) return false;
  if (s.minAmount != null && c.amount < s.minAmount) return false;
  return true;
}

/** The first active rule that would claim this case, priority order. */
export function ruleFor(c: DisputeCase, rules: RdrRule[]): RdrRule | undefined {
  return rules.find((r) => matchesRule(r, c));
}

export type RuleVerdict = "keeping" | "review" | "costly" | "no-data";

export interface RuleImpact {
  rule: RdrRule;
  fired: number; //          deflections this rule produced
  refunded: number; //       EUR auto-refunded away by it
  fees: number; //           EUR of network fees it has run up
  // The counterfactual: cases matching the SAME profile that were actually
  // fought. If the team beats this profile, the rule is buying off winnable
  // disputes — which is invisible in the win rate, because deflections are
  // excluded from it.
  comparable: WinRateResult;
  target: number;
  estGivenAway: number; //   EUR ≈ fired × comparable win rate × average value
  verdict: RuleVerdict;
}

// Below ~5 decided comparables the counterfactual is noise, not a signal.
const MIN_COMPARABLES = 5;
const BAND = 5; // percentage points either side of target before we call it

export function ruleImpact(rule: RdrRule, cases: DisputeCase[]): RuleImpact {
  const fired = cases.filter((c) => c.deflection?.ruleId === rule.id);
  const refunded = fired.reduce((s, c) => s + c.amount, 0);
  const fees = fired.reduce((s, c) => s + (c.deflection?.fee ?? 0), 0);

  // Same profile, but fought: no deflection of any kind on the case.
  const comparable = computeWinRate(
    cases.filter((c) => !c.deflection && matchesRule(rule, c)),
  );

  const target = targetFor(rule.processor);
  const rate = comparable.winRate;

  let verdict: RuleVerdict = "no-data";
  if (rate != null && comparable.decided >= MIN_COMPARABLES) {
    if (rate >= target + BAND) verdict = "costly";
    else if (rate <= target - BAND) verdict = "keeping";
    else verdict = "review";
  }

  const avg = fired.length ? refunded / fired.length : 0;
  const estGivenAway = rate == null ? 0 : fired.length * (rate / 100) * avg;

  return { rule, fired: fired.length, refunded, fees, comparable, target, estGivenAway, verdict };
}

export function scopeSummary(rule: RdrRule): string {
  const s = rule.scope;
  const parts: string[] = [];
  parts.push(s.stores?.length ? s.stores.join(", ") : "all stores");
  parts.push(s.caseTypes?.length ? s.caseTypes.join(" / ") : "any reason");
  if (s.minAmount != null && s.maxAmount != null)
    parts.push(`€${s.minAmount}–€${s.maxAmount}`);
  else if (s.maxAmount != null) parts.push(`≤ €${s.maxAmount}`);
  else if (s.minAmount != null) parts.push(`≥ €${s.minAmount}`);
  else parts.push("any value");
  return parts.join(" · ");
}

// Supabase-backed store for RDR rules.
//
// Deliberately framework-agnostic — plain supabase-js, no Next-specific APIs —
// so the same module drops into the Vite app that owns the live database.
//
// Scope stores are persisted as store IDs, not names: this operation renames
// brands (Fjorden Mode became Leon Boutique on 2026-04-16) and a rule that
// silently stopped matching after a rename would keep spending money on the
// wrong disputes. Names are resolved at the edges, here.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { CaseType, Processor, RdrRule } from "./types";

// The live database speaks lowercase processor slugs (stores.processors), while
// the app's domain type is capitalised. RDR is card-network only, so PayPal has
// no slug here by design.
const TO_SLUG: Partial<Record<Processor, string>> = {
  Whop: "whop",
  Shopify: "shopify_payments",
};
const FROM_SLUG: Record<string, Processor> = {
  whop: "Whop",
  shopify_payments: "Shopify",
};

export interface RuleRow {
  id: string;
  name: string;
  processor: string;
  store_ids: string[] | null;
  case_types: string[] | null;
  min_amount: number | string | null;
  max_amount: number | string | null;
  fee_per_fire: number | string;
  monthly_cap: number | null;
  status: RdrRule["status"];
  priority: number;
  note: string | null;
  updated_at: string;
}

let _client: SupabaseClient | null | undefined;

/**
 * Server-side client. Uses the service-role key, which bypasses RLS — so this
 * module must never be imported into client-side code, and the key must never
 * be exposed through a NEXT_PUBLIC_ variable.
 *
 * Returns null when unconfigured, which is the signal to fall back to the
 * in-memory seed rather than crash.
 */
export function rulesClient(): SupabaseClient | null {
  if (_client !== undefined) return _client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  _client =
    url && key
      ? createClient(url, key, { auth: { persistSession: false } })
      : null;
  return _client;
}

export function isPersistent(): boolean {
  return rulesClient() !== null;
}

const num = (v: number | string | null | undefined): number | undefined =>
  v == null ? undefined : Number(v);

export function rowToRule(row: RuleRow, storeNames: Map<string, string>): RdrRule {
  return {
    id: row.id,
    name: row.name,
    processor: FROM_SLUG[row.processor] ?? "Whop",
    scope: {
      // An id with no matching store is dropped rather than shown as a raw
      // uuid — a deleted store cannot scope anything.
      stores: row.store_ids?.length
        ? row.store_ids
            .map((id) => storeNames.get(id))
            .filter((n): n is string => Boolean(n))
        : undefined,
      caseTypes: row.case_types?.length
        ? (row.case_types as CaseType[])
        : undefined,
      minAmount: num(row.min_amount),
      maxAmount: num(row.max_amount),
    },
    feePerFire: Number(row.fee_per_fire),
    monthlyCap: row.monthly_cap ?? undefined,
    status: row.status,
    priority: row.priority,
    note: row.note ?? undefined,
    createdBy: "",
    updatedAt: row.updated_at.slice(0, 10),
  };
}

/** name -> id and id -> name, for translating rule scope at the boundary. */
export async function storeLookup(client: SupabaseClient): Promise<{
  byId: Map<string, string>;
  byName: Map<string, string>;
}> {
  const { data, error } = await client.from("stores").select("id, name");
  if (error) throw new Error(`could not read stores: ${error.message}`);
  const byId = new Map<string, string>();
  const byName = new Map<string, string>();
  for (const s of data ?? []) {
    byId.set(s.id as string, s.name as string);
    byName.set(s.name as string, s.id as string);
  }
  return { byId, byName };
}

export async function fetchRules(client: SupabaseClient): Promise<RdrRule[]> {
  const [{ data, error }, lookup] = await Promise.all([
    client.from("rdr_rules").select("*").order("priority"),
    storeLookup(client),
  ]);
  if (error) throw new Error(`could not read rdr_rules: ${error.message}`);
  return (data as RuleRow[]).map((row) => rowToRule(row, lookup.byId));
}

export interface PersistInput {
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
}

export async function persistRule(
  client: SupabaseClient,
  input: PersistInput,
  id: string,
): Promise<void> {
  const processor = TO_SLUG[input.processor];
  // Belt and braces with the table's CHECK: RDR is card-network only.
  if (!processor) throw new Error(`${input.processor} has no RDR programme`);

  const { byName } = await storeLookup(client);
  // An unknown store name is rejected, never dropped. Silently narrowing a
  // rule's scope would change which disputes get auto-refunded.
  const unknown = input.stores.filter((n) => !byName.has(n));
  if (unknown.length) {
    throw new Error(`unknown store(s): ${unknown.join(", ")}`);
  }

  const { error } = await client.from("rdr_rules").upsert({
    id,
    name: input.name,
    processor,
    store_ids: input.stores.length
      ? input.stores.map((n) => byName.get(n)!)
      : null,
    case_types: input.caseTypes.length ? input.caseTypes : null,
    min_amount: input.minAmount ?? null,
    max_amount: input.maxAmount ?? null,
    fee_per_fire: input.feePerFire,
    monthly_cap: input.monthlyCap ?? null,
    status: input.status,
    priority: input.priority,
    note: input.note ?? null,
  });
  if (error) throw new Error(`could not save rule: ${error.message}`);
}

export async function persistStatus(
  client: SupabaseClient,
  id: string,
  status: RdrRule["status"],
): Promise<void> {
  const { error } = await client
    .from("rdr_rules")
    .update({ status })
    .eq("id", id);
  if (error) throw new Error(`could not update rule: ${error.message}`);
}

export async function persistDelete(
  client: SupabaseClient,
  id: string,
): Promise<void> {
  const { error } = await client.from("rdr_rules").delete().eq("id", id);
  if (error) throw new Error(`could not delete rule: ${error.message}`);
}

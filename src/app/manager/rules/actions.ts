"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCases } from "@/lib/data";
import { deleteRule, getRule, setRuleStatus, upsertRule } from "@/lib/rules";
import { CURRENT_AGENT } from "@/lib/session";
import type { CaseType, Processor, RdrRule } from "@/lib/types";

// RDR and CDRN are card-network programmes — a PayPal rule is not a thing that
// can exist, which is why the rdr_rules table carries the same check.
const CARD_PROCESSORS: Processor[] = ["Whop", "Shopify"];
const CASE_TYPES: CaseType[] = [
  "INAD",
  "INR",
  "CNP",
  "Unauthorized",
  "Subscription",
  "Other",
];
const STATUSES: RdrRule["status"][] = ["active", "paused", "draft"];

function text(fd: FormData, key: string): string {
  return String(fd.get(key) ?? "").trim();
}

function num(fd: FormData, key: string): number | undefined {
  const raw = text(fd, key);
  if (!raw) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

function refresh() {
  revalidatePath("/manager/rules");
  revalidatePath("/manager/alerts");
  revalidatePath("/manager");
}

// A write that fails must say so. Swallowing it would leave the manager looking
// at a rule they believe is saved while it is still spending money the old way.
async function guard(work: () => Promise<void>) {
  try {
    await work();
  } catch (e) {
    const message = e instanceof Error ? e.message : "could not save";
    redirect(`/manager/rules?error=${encodeURIComponent(message)}`);
  }
  refresh();
}

export async function saveRule(formData: FormData) {
  const name = text(formData, "name");
  const processor = text(formData, "processor") as Processor;
  const status = text(formData, "status") as RdrRule["status"];

  // A rule with no name, or one aimed at PayPal, is rejected rather than
  // silently coerced — a mis-scoped rule spends real money every time it fires.
  if (!name) return;
  if (!CARD_PROCESSORS.includes(processor)) return;

  const min = num(formData, "minAmount");
  const max = num(formData, "maxAmount");
  // An inverted band would match nothing; drop the floor rather than store it.
  const minAmount = max != null && min != null && min > max ? undefined : min;

  await guard(async () => {
    await upsertRule({
      id: text(formData, "id") || undefined,
      name,
      processor,
      stores: text(formData, "stores")
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean),
      caseTypes: formData
        .getAll("caseTypes")
        .map((v) => String(v) as CaseType)
        .filter((v) => CASE_TYPES.includes(v)),
      minAmount,
      maxAmount: max,
      feePerFire: num(formData, "feePerFire") ?? 30,
      monthlyCap: num(formData, "monthlyCap"),
      priority: num(formData, "priority") ?? 100,
      status: STATUSES.includes(status) ? status : "draft",
      note: text(formData, "note") || undefined,
      createdBy: CURRENT_AGENT,
    });
  });
}

export async function toggleRule(formData: FormData) {
  const id = text(formData, "id");
  const rule = await getRule(id);
  if (!rule) return;
  await guard(() =>
    setRuleStatus(id, rule.status === "active" ? "paused" : "active").then(
      () => undefined,
    ),
  );
}

export async function removeRule(formData: FormData) {
  const id = text(formData, "id");
  // A rule that has already fired is referenced by every deflection it caused,
  // so deleting it would orphan that history. Pause it instead.
  const hasFired = getCases().some((c) => c.deflection?.ruleId === id);
  await guard(async () => {
    if (hasFired) await setRuleStatus(id, "paused");
    else await deleteRule(id);
  });
}

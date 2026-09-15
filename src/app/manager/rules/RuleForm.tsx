import { saveRule } from "./actions";
import type { CaseType, RdrRule } from "@/lib/types";

const CASE_TYPES: CaseType[] = [
  "INAD",
  "INR",
  "CNP",
  "Unauthorized",
  "Subscription",
  "Other",
];

const field =
  "w-full rounded-md border border-line bg-panel2 px-3 py-2 text-sm text-ice outline-none focus:border-gold/60";
const label = "block text-[10px] uppercase tracking-wide text-slate-500";

/**
 * Create / edit form. Plain HTML posting to a server action — no client state,
 * so it works with JS disabled and there is nothing to get out of sync.
 */
export function RuleForm({
  rule,
  submitLabel,
}: {
  rule?: RdrRule;
  submitLabel: string;
}) {
  const s = rule?.scope;
  return (
    <form action={saveRule} className="space-y-4">
      {rule ? <input type="hidden" name="id" value={rule.id} /> : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <label className={label} htmlFor={`name-${rule?.id ?? "new"}`}>
            Rule name
          </label>
          <input
            id={`name-${rule?.id ?? "new"}`}
            name="name"
            required
            defaultValue={rule?.name}
            placeholder="Low-value auto-resolve"
            className={`${field} mt-1`}
          />
        </div>
        <div>
          <label className={label}>Processor</label>
          <select
            name="processor"
            defaultValue={rule?.processor ?? "Whop"}
            className={`${field} mt-1`}
          >
            <option value="Whop">Whop</option>
            <option value="Shopify">Shopify</option>
          </select>
          <p className="mt-1 text-[10px] text-slate-500">
            Card networks only — PayPal has no RDR.
          </p>
        </div>
        <div>
          <label className={label}>Status</label>
          <select
            name="status"
            defaultValue={rule?.status ?? "draft"}
            className={`${field} mt-1`}
          >
            <option value="draft">Draft — never fires</option>
            <option value="active">Active — fires</option>
            <option value="paused">Paused</option>
          </select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <label className={label}>Stores</label>
          <input
            name="stores"
            defaultValue={s?.stores?.join(", ")}
            placeholder="blank = every store on this processor"
            className={`${field} mt-1`}
          />
        </div>
        <div>
          <label className={label}>Min order value (€)</label>
          <input
            name="minAmount"
            type="number"
            min={0}
            step={1}
            defaultValue={s?.minAmount}
            className={`${field} mt-1`}
          />
        </div>
        <div>
          <label className={label}>Max order value (€)</label>
          <input
            name="maxAmount"
            type="number"
            min={0}
            step={1}
            defaultValue={s?.maxAmount}
            placeholder="blank = any value"
            className={`${field} mt-1`}
          />
        </div>
      </div>

      <div>
        <span className={label}>Dispute reasons</span>
        <div className="mt-2 flex flex-wrap gap-3">
          {CASE_TYPES.map((t) => (
            <label
              key={t}
              className="flex items-center gap-2 text-xs text-slate-300"
            >
              <input
                type="checkbox"
                name="caseTypes"
                value={t}
                defaultChecked={s?.caseTypes?.includes(t)}
                className="h-3.5 w-3.5 accent-gold"
              />
              {t}
            </label>
          ))}
        </div>
        <p className="mt-1 text-[10px] text-slate-500">
          None ticked = every reason. INR and Unauthorized are Seller-Protection
          covered and winnable — think twice before auto-refunding them.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className={label}>Fee per firing (€)</label>
          <input
            name="feePerFire"
            type="number"
            min={0}
            step={1}
            defaultValue={rule?.feePerFire ?? 30}
            className={`${field} mt-1`}
          />
        </div>
        <div>
          <label className={label}>Monthly cap</label>
          <input
            name="monthlyCap"
            type="number"
            min={0}
            step={1}
            defaultValue={rule?.monthlyCap}
            placeholder="no cap"
            className={`${field} mt-1`}
          />
        </div>
        <div>
          <label className={label}>Priority</label>
          <input
            name="priority"
            type="number"
            min={0}
            step={1}
            defaultValue={rule?.priority ?? 100}
            className={`${field} mt-1`}
          />
          <p className="mt-1 text-[10px] text-slate-500">
            Lower fires first when several match.
          </p>
        </div>
      </div>

      <div>
        <label className={label}>Why this rule exists</label>
        <textarea
          name="note"
          rows={2}
          defaultValue={rule?.note}
          placeholder="The reasoning, so the next person knows whether it still holds."
          className={`${field} mt-1`}
        />
      </div>

      <button
        type="submit"
        className="rounded-md border border-gold/40 bg-gold/15 px-4 py-2 text-sm text-gold transition hover:bg-gold/25"
      >
        {submitLabel}
      </button>
    </form>
  );
}

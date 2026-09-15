import { getCases } from "@/lib/data";
import { eur } from "@/lib/ops";
import {
  getRules,
  isPersistent,
  ruleImpact,
  scopeSummary,
  type RuleVerdict,
} from "@/lib/rules";
import {
  Chip,
  FootNote,
  HeroCard,
  PageTitle,
  Panel,
  Pct,
} from "@/components/ui";

import { RuleForm } from "./RuleForm";
import { removeRule, toggleRule } from "./actions";

export const dynamic = "force-dynamic";

const VERDICT: Record<RuleVerdict, { label: string; className: string }> = {
  costly: {
    label: "giving away winnable",
    className: "bg-danger/20 text-danger",
  },
  review: { label: "borderline", className: "bg-goldbright/15 text-goldbright" },
  keeping: { label: "earning its place", className: "bg-success/20 text-success" },
  "no-data": { label: "too few comparables", className: "bg-panel2 text-slate-500" },
};

function StatusPill({ status }: { status: "active" | "paused" | "draft" }) {
  const cls =
    status === "active"
      ? "bg-success/20 text-success"
      : status === "paused"
        ? "bg-panel2 text-slate-400"
        : "bg-panel2 text-slate-500";
  return (
    <span className={`rounded px-2 py-0.5 text-[10px] uppercase tracking-wide ${cls}`}>
      {status}
    </span>
  );
}

export default async function RdrRules({
  searchParams,
}: {
  searchParams?: { error?: string };
}) {
  const cases = getCases();
  const persistent = isPersistent();
  const impacts = (await getRules()).map((r) => ruleImpact(r, cases));

  const active = impacts.filter((i) => i.rule.status === "active");
  const fired = impacts.reduce((s, i) => s + i.fired, 0);
  const refunded = impacts.reduce((s, i) => s + i.refunded, 0);
  const fees = impacts.reduce((s, i) => s + i.fees, 0);
  const givenAway = impacts.reduce((s, i) => s + i.estGivenAway, 0);

  return (
    <div className="space-y-6">
      <PageTitle
        title="RDR Rules"
        subtitle="The standing rules that decide which disputes are bought off automatically and which ones the team gets to fight. Every rule is scored against the cases matching the same profile that were actually fought — a rule firing on a profile we beat is spending money to lose."
      />

      {searchParams?.error ? (
        <div className="rounded-md border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          Not saved — {searchParams.error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <HeroCard
          label="Active rules"
          value={active.length}
          sub={`${impacts.length - active.length} paused or draft`}
          tone="good"
        />
        <HeroCard
          label="Firings"
          value={fired}
          sub="disputes auto-refunded by rule"
        />
        <HeroCard
          label="Cost to date"
          value={eur(refunded + fees)}
          sub={`${eur(refunded)} refunded · ${eur(fees)} fees`}
          tone="warn"
        />
        <HeroCard
          label="Winnable given away"
          value={eur(givenAway)}
          sub="est. value on profiles we usually beat"
          tone={givenAway > 0 ? "bad" : "good"}
        />
      </div>

      <Panel
        title="Rules"
        subtitle="Evaluated in priority order — the first match wins"
        right={<Chip>Card networks only</Chip>}
      >
        <div className="space-y-2">
          {impacts.map((i) => {
            const r = i.rule;
            const v = VERDICT[i.verdict];
            return (
              <details
                key={r.id}
                className="group rounded-md border border-line bg-panel2"
              >
                <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                  <span className="font-head text-xs text-slate-500">
                    #{r.priority}
                  </span>
                  <span className="min-w-[180px] flex-1">
                    <span className="text-sm font-semibold text-ice">
                      {r.name}
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      {r.processor} · {scopeSummary(r)}
                    </span>
                  </span>
                  <StatusPill status={r.status} />
                  <span className="text-right text-xs text-slate-400">
                    <span className="block text-ice">{i.fired} fired</span>
                    {eur(i.refunded)} + {eur(i.fees)} fees
                  </span>
                  <span className="text-right text-xs text-slate-400">
                    <span className="block text-ice">
                      <Pct value={i.comparable.winRate} /> fought
                    </span>
                    {i.comparable.decided} decided · target {i.target}%
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] uppercase tracking-wide ${v.className}`}
                  >
                    {v.label}
                  </span>
                </summary>

                <div className="border-t border-line px-4 py-4">
                  {r.note ? (
                    <p className="mb-4 text-xs italic text-slate-400">
                      “{r.note}” — {r.createdBy}, updated {r.updatedAt}
                    </p>
                  ) : null}

                  {i.verdict === "costly" ? (
                    <p className="mb-4 rounded border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-slate-300">
                      Cases matching this scope that we actually fought come in
                      at <Pct value={i.comparable.winRate} />, above the{" "}
                      {i.target}% target. This rule has auto-refunded{" "}
                      {i.fired} of them — roughly{" "}
                      <span className="text-danger">{eur(i.estGivenAway)}</span>{" "}
                      of order value on a profile the team beats. Narrow the
                      scope or pause it.
                    </p>
                  ) : null}

                  <RuleForm rule={r} submitLabel="Save changes" />

                  <div className="mt-4 flex gap-2 border-t border-line pt-4">
                    <form action={toggleRule}>
                      <input type="hidden" name="id" value={r.id} />
                      <button
                        type="submit"
                        className="rounded-md border border-line px-3 py-1.5 text-xs text-slate-300 transition hover:border-gold/50 hover:text-gold"
                      >
                        {r.status === "active" ? "Pause rule" : "Activate rule"}
                      </button>
                    </form>
                    <form action={removeRule}>
                      <input type="hidden" name="id" value={r.id} />
                      <button
                        type="submit"
                        className="rounded-md border border-line px-3 py-1.5 text-xs text-slate-400 transition hover:border-danger/50 hover:text-danger"
                      >
                        {i.fired > 0 ? "Retire (keeps history)" : "Delete rule"}
                      </button>
                    </form>
                  </div>
                  {i.fired > 0 ? (
                    <p className="mt-2 text-[10px] text-slate-500">
                      This rule is referenced by {i.fired} deflections, so
                      retiring pauses it rather than deleting the history.
                    </p>
                  ) : null}
                </div>
              </details>
            );
          })}
        </div>

        <FootNote>
          <span className="text-slate-400">Fought</span> is the counterfactual:
          the defended win rate on cases matching the same scope that were never
          deflected. Deflections are EXCLUDED from the win rate, so a rule drawn
          too wide never shows up as a loss — it shows up as disputes that
          quietly never reached anyone. A rule is called{" "}
          <span className="text-danger">giving away winnable</span> when that
          rate sits 5+ points above the processor&apos;s target,{" "}
          <span className="text-success">earning its place</span> when it sits
          5+ points below, and is left unscored under five decided comparables
          rather than judged on noise.
        </FootNote>
      </Panel>

      <Panel
        title="Add a rule"
        subtitle="A new rule starts as a draft and fires nothing until you activate it"
      >
        <details className="group">
          <summary className="cursor-pointer text-sm text-gold hover:text-goldbright">
            New RDR rule
          </summary>
          <div className="mt-4">
            <RuleForm submitLabel="Create rule" />
          </div>
        </details>
        <FootNote>
          {persistent ? (
            <>
              Edits are written to the{" "}
              <span className="text-slate-400">rdr_rules</span> table in Supabase
              and survive restarts.
            </>
          ) : (
            <>
              <span className="text-danger">Not connected to Supabase.</span>{" "}
              SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are unset, so rules are
              being read from the in-memory seed and edits will be lost on
              restart.
            </>
          )}{" "}
          Either way they do not reach Verifi — mirror anything you change here
          in the Verifi console until that sync is built.
        </FootNote>
      </Panel>
    </div>
  );
}

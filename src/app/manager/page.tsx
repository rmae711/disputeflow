import Link from "next/link";

import { getCases, now } from "@/lib/data";
import {
  byMonth,
  byStore,
  eur,
  glance,
  headline,
  monthLabel,
  monthParam,
  parseMonth,
  priorityAlerts,
  receivedIn,
  rollingWindowRate,
  rollup,
  shiftMonth,
  shortDay,
  dueWithin,
} from "@/lib/ops";
import { managerRollup } from "@/lib/kpi";
import { targetFor } from "@/lib/winrate";
import type { Processor } from "@/lib/types";
import {
  AlertRow,
  Chip,
  DeltaBadge,
  FootNote,
  GlanceStat,
  HeroCard,
  MetricTile,
  Panel,
  Pct,
  TargetBadge,
} from "@/components/ui";

export const dynamic = "force-dynamic";

function MonthNav({ month, current }: { month: Date; current: Date }) {
  const prev = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  const atLatest =
    month.getFullYear() === current.getFullYear() &&
    month.getMonth() === current.getMonth();
  const btn =
    "flex h-9 w-9 items-center justify-center rounded-md border border-line bg-panel text-slate-300 transition hover:border-gold/50 hover:text-gold";

  return (
    <div className="flex items-center gap-2">
      <Link href={`/manager?m=${monthParam(prev)}`} className={btn} aria-label="Previous month">
        ‹
      </Link>
      <div className="rounded-md border border-line bg-panel px-4 py-2 text-sm text-ice">
        {monthLabel(month)}
      </div>
      {atLatest ? (
        <span className={`${btn} cursor-not-allowed opacity-40`} aria-hidden>
          ›
        </span>
      ) : (
        <Link href={`/manager?m=${monthParam(next)}`} className={btn} aria-label="Next month">
          ›
        </Link>
      )}
    </div>
  );
}

function PipelineStage({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "won" | "lost" | "warn";
}) {
  const color =
    tone === "won"
      ? "text-success"
      : tone === "lost"
        ? "text-danger"
        : tone === "warn"
          ? "text-goldbright"
          : "text-ice";
  return (
    <div>
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className={`mt-1 font-head text-2xl font-semibold ${color}`}>
        {value}
      </div>
    </div>
  );
}

function Th({
  children,
  align = "left",
}: {
  children: React.ReactNode;
  align?: "left" | "right";
}) {
  return (
    <th
      className={`px-4 py-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500 ${
        align === "right" ? "text-right" : "text-left"
      }`}
    >
      {children}
    </th>
  );
}

function Num({
  children,
  className = "text-slate-300",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <td className={`px-4 py-3 text-right text-sm ${className}`}>{children}</td>;
}

export default function Operations({
  searchParams,
}: {
  searchParams?: { m?: string };
}) {
  const cases = getCases();
  const ref = now();
  const month = parseMonth(searchParams?.m, ref);
  const currentMonth = new Date(ref.getFullYear(), ref.getMonth(), 1);

  const g = glance(cases, ref);
  const head = headline(cases, ref);
  const alerts = priorityAlerts(cases, ref);

  const cohort = receivedIn(cases, month);
  const cohortRollup = rollup(cohort, ref);
  const cohortAtRisk = cohort
    .filter((c) => c.outcome === "Open")
    .reduce((sum, c) => sum + c.amount, 0);
  const dueIn48h = cases.filter((c) => dueWithin(c, ref, 48)).length;
  const rolling = rollingWindowRate(cases, ref);

  const processors = managerRollup(cases, ref);
  const stores = byStore(cohort, ref);
  const months = byMonth(cases, ref);

  return (
    <div className="space-y-6">
      {/* ---------- header ---------- */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-slate-500">
            {ref.toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </div>
          <h1 className="mt-1 font-head text-4xl font-semibold text-ice">
            Operations
          </h1>
        </div>
        <MonthNav month={month} current={currentMonth} />
      </div>

      {/* ---------- today at a glance ---------- */}
      <div className="rounded-lg border border-line bg-panel">
        <div className="border-b border-line px-5 pb-2 pt-4 text-[10px] uppercase tracking-[0.2em] text-slate-500">
          Today at a glance
        </div>
        <div className="grid grid-cols-2 divide-line sm:grid-cols-3 sm:divide-x lg:grid-cols-6">
          <GlanceStat
            label="Received today"
            value={g.receivedToday}
            sub="new disputes"
          />
          <GlanceStat
            label="Due today"
            value={g.dueToday}
            sub="deadline today"
            tone={g.dueToday > 0 ? "warn" : "default"}
          />
          <GlanceStat
            label="Overdue"
            value={g.overdue}
            sub="past deadline"
            tone={g.overdue > 0 ? "bad" : "good"}
          />
          <GlanceStat
            label="Answered today"
            value={g.answeredToday}
            sub="submitted to processor"
            tone="good"
          />
          <GlanceStat
            label="Unassigned"
            value={g.unassigned}
            sub="awaiting agent"
            tone={g.unassigned > 0 ? "bad" : "good"}
          />
          <GlanceStat
            label="Warnings"
            value={g.evidenceGaps}
            sub={`${g.protectedOpen} open · INR / Unauthorized`}
            tone={g.evidenceGaps > 0 ? "warn" : "good"}
          />
        </div>
      </div>

      {/* ---------- headline cards ---------- */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <HeroCard
          label="Open disputes"
          value={head.openDisputes}
          sub={
            <>
              {head.dueToday} due today
              <div className="text-[11px] text-slate-500">
                {cohortRollup.total} received in {monthLabel(month)}
              </div>
            </>
          }
          badge={<DeltaBadge delta={head.delta.open} />}
          trend={head.trend.open}
        />
        <HeroCard
          label="Overdue"
          value={head.overdue}
          sub="past deadline"
          tone={head.overdue > 0 ? "bad" : "good"}
          badge={<DeltaBadge delta={head.delta.overdue} />}
          trend={head.trend.overdue}
        />
        <HeroCard
          label="Unassigned pool"
          value={head.unassigned}
          sub={
            head.oldestUnassigned
              ? `oldest deadline ${shortDay(head.oldestUnassigned)}`
              : "awaiting agent"
          }
          tone={head.unassigned > 0 ? "warn" : "good"}
          badge={<DeltaBadge delta={head.delta.unassigned} />}
          trend={head.trend.unassigned}
        />
        <HeroCard
          label="At risk"
          value={eur(head.atRisk)}
          sub="claim exposure"
          tone="good"
          badge={
            <DeltaBadge
              delta={head.delta.atRisk}
              display={eur(Math.abs(head.delta.atRisk))}
            />
          }
          trend={head.trend.atRisk}
        />
        <HeroCard
          label="Refund requests"
          value={head.refundsPending}
          sub={
            head.refundsPending === 0
              ? "none pending"
              : `${eur(head.refundsValue)} awaiting payout`
          }
          tone={head.refundsPending > 0 ? "warn" : "good"}
          trend={head.trend.refunds}
        />
      </div>

      {/* ---------- alerts + operational health ---------- */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)]">
        <Panel title="Priority alerts" subtitle="Live signals">
          <div className="space-y-2">
            {alerts.map((a) => (
              <AlertRow
                key={a.id}
                href={a.href}
                title={a.title}
                note={a.note}
                level={a.level}
              />
            ))}
          </div>
        </Panel>

        <Panel
          title="Operational health"
          subtitle={`Pipeline & response metrics · ${monthLabel(month)} intake`}
        >
          <div className="text-[10px] uppercase tracking-[0.2em] text-slate-500">
            Pipeline
          </div>
          <div className="mt-3 grid grid-cols-4 gap-4 sm:grid-cols-7">
            <PipelineStage label="Received" value={cohortRollup.total} />
            <PipelineStage
              label="Unassigned"
              value={cohortRollup.unassigned}
              tone={cohortRollup.unassigned > 0 ? "warn" : undefined}
            />
            <PipelineStage label="In work" value={cohortRollup.inWork} />
            <PipelineStage label="Submitted" value={cohortRollup.answered} />
            <PipelineStage label="Won" value={cohortRollup.won} tone="won" />
            <PipelineStage label="Lost" value={cohortRollup.lost} tone="lost" />
            <PipelineStage
              label="Deflected"
              value={cohortRollup.deflected}
              tone="warn"
            />
          </div>

          <div className="mt-4 grid grid-cols-2 divide-line rounded-md border border-line bg-panel2 sm:grid-cols-4 sm:divide-x">
            <MetricTile
              label="Win rate · gross"
              value={<Pct value={cohortRollup.rate.winRate} />}
              sub={`hard ${
                cohortRollup.rate.hardWinRate == null
                  ? "—"
                  : `${cohortRollup.rate.hardWinRate.toFixed(1)}%`
              } · ${cohortRollup.won}W / ${cohortRollup.decided}`}
              tone="good"
            />
            <MetricTile
              label="Due in 48h"
              value={dueIn48h}
              sub="upcoming"
              tone={dueIn48h > 0 ? "warn" : "good"}
            />
            <MetricTile
              label="Overdue"
              value={g.overdue}
              sub="past deadline"
              tone={g.overdue > 0 ? "bad" : "good"}
            />
            <MetricTile
              label="At risk"
              value={eur(cohortAtRisk)}
              sub="claim exposure"
              tone="good"
            />
          </div>

          <FootNote>
            This panel follows one month&apos;s intake, not the rolling window —
            so it will not match the locked KPI below, and is not a substitute
            for it.
          </FootNote>
        </Panel>
      </div>

      {/* ---------- the locked KPI ---------- */}
      <Panel
        title="Win rate — rolling window"
        subtitle="The locked KPI: anchored on decision date, recalculated daily · PayPal 30 days, Whop &amp; Shopify 60 days"
        right={<Chip>Locked definition</Chip>}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {processors.map((p) => (
            <div
              key={p.processor}
              className="rounded-md border border-line bg-panel2 px-4 py-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm text-ice">{p.processor}</span>
                <TargetBadge value={p.result.winRate} target={p.target} />
              </div>
              <div className="mt-2 font-head text-3xl font-semibold text-gold">
                <Pct value={p.result.winRate} />
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                hard <Pct value={p.result.hardWinRate} /> · {p.result.wins} of{" "}
                {p.result.decided} decided
              </div>
              <div className="mt-2 border-t border-line pt-2 text-[11px] text-slate-500">
                {p.result.deflected > 0 ? (
                  <>
                    Processor view{" "}
                    <span className="text-goldbright">
                      <Pct value={p.result.processorWinRate} />
                    </span>{" "}
                    — {p.result.deflected} RDR / alert auto-refunds in their
                    denominator
                  </>
                ) : (
                  <>No RDR or alert cover on this processor</>
                )}
              </div>
            </div>
          ))}
        </div>
        <FootNote>
          Blended across processors: <span className="text-gold">
            <Pct value={rolling.winRate} />
          </span>{" "}
          gross ·{" "}
          <span className="text-slate-300">
            <Pct value={rolling.hardWinRate} />
          </span>{" "}
          hard, on {rolling.decided} decided cases. Below target for four
          consecutive weeks is the formal RED trigger.
        </FootNote>
      </Panel>

      {/* ---------- win rate by store ---------- */}
      <Panel
        title="Win rate by store"
        subtitle={`Gross win rate is the locked definition (settlements count as wins); hard win rate shown for reference · ${monthLabel(
          month,
        )} intake`}
        right={<Chip>Decided-to-date</Chip>}
      >
        {stores.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            No disputes received in {monthLabel(month)}.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-line">
                <tr>
                  <Th>Store</Th>
                  <Th align="right">Won</Th>
                  <Th align="right">Lost</Th>
                  <Th align="right">RDR</Th>
                  <Th align="right">Settled</Th>
                  <Th align="right">Refunded</Th>
                  <Th align="right">Pending</Th>
                  <Th align="right">Gross</Th>
                  <Th align="right">Defended</Th>
                  <Th align="right">Hard</Th>
                </tr>
              </thead>
              <tbody>
                {stores.map((s) => {
                  const target = targetFor(s.processor as Processor);
                  const onTarget =
                    s.rate.winRate != null && s.rate.winRate >= target;
                  return (
                    <tr
                      key={s.store}
                      className="border-b border-line/60 last:border-0 hover:bg-panel2/60"
                    >
                      <td className="px-4 py-3 text-sm text-ice">
                        {s.store}
                        <span className="ml-2 text-[10px] uppercase tracking-wide text-slate-500">
                          {s.processor}
                        </span>
                      </td>
                      <Num className="text-success">{s.won}</Num>
                      <Num>{s.lost}</Num>
                      <Num className={s.deflected > 0 ? "text-goldbright" : "text-slate-600"}>
                        {s.deflected}
                      </Num>
                      <Num className="text-gold">{s.settled}</Num>
                      <Num className="text-goldbright">{s.refunded}</Num>
                      <Num>{s.pending}</Num>
                      <Num className="text-slate-400">
                        <Pct value={s.rate.processorWinRate} />
                      </Num>
                      <td
                        className={`px-4 py-3 text-right font-head text-xl font-semibold ${
                          s.rate.winRate == null
                            ? "text-slate-500"
                            : onTarget
                              ? "text-success"
                              : "text-danger"
                        }`}
                      >
                        <Pct value={s.rate.winRate} />
                        <div className="text-[10px] font-body font-normal uppercase tracking-wide text-slate-500">
                          ≥{target}% target
                        </div>
                      </td>
                      <Num className="text-slate-400">
                        <Pct value={s.rate.hardWinRate} />
                      </Num>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <FootNote>
          <span className="text-slate-400">Defended</span> = (Won + Cancelled +
          Offer accepted + Refunded–customer retracted) ÷ (those + Lost + Full
          refund–gave up) — the locked win-rate definition and the KPI;
          settlements count as wins because settling is the strategy.{" "}
          <span className="text-slate-400">Settled</span> is the slice of those
          wins that came from the offer ladder rather than a clean win.{" "}
          <span className="text-slate-400">Refunded</span> = genuine
          cancellations and returned merchandise — EXCLUDED from the win rate
          entirely, but still money out.{" "}
          <span className="text-slate-400">RDR</span> = disputes auto-refunded by
          Visa RDR or an early alert before anyone could work them — EXCLUDED
          from Defended for the same reason an open case is: the team never got
          to fight them.{" "}
          <span className="text-slate-400">Gross</span> = wins ÷ (wins + losses +
          RDR), which is how the processor&apos;s own dashboard counts it — use
          this one when reconciling against PayPal&apos;s or Whop&apos;s screen,
          never as the KPI.{" "}
          <span className="text-slate-400">Hard</span> = Won ÷ (Won + Lost), the
          combat rate — coaching stat only, never shown without Defended beside
          it.
        </FootNote>
      </Panel>

      {/* ---------- win rate by intake month ---------- */}
      <Panel
        title="Win rate — RDR-adjusted"
        subtitle="Each month's disputes followed through to their outcome · Defended excludes RDR, Gross counts it · click a month to load it above"
        right={<Chip>Intake cohort</Chip>}
      >
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-line">
              <tr>
                <Th>Month</Th>
                <Th align="right">Received</Th>
                <Th align="right">Alerts</Th>
                <Th align="right">RDR</Th>
                <Th align="right">Missed</Th>
                <Th align="right">Decided</Th>
                <Th align="right">Pending</Th>
                <Th align="right">Late</Th>
                <Th align="right">Coverage</Th>
                <Th align="right">Gross</Th>
                <Th align="right">Defended</Th>
                <Th align="right">Hard</Th>
              </tr>
            </thead>
            <tbody>
              {months.map((m) => {
                const selected = m.param === monthParam(month);
                return (
                  <tr
                    key={m.param}
                    className={`border-b border-line/60 last:border-0 ${
                      selected ? "bg-panel2/70" : "hover:bg-panel2/40"
                    }`}
                  >
                    <td className="px-4 py-3 text-sm">
                      <Link
                        href={`/manager?m=${m.param}`}
                        className="text-ice hover:text-gold"
                      >
                        {m.label}
                      </Link>
                    </td>
                    <Num>{m.total}</Num>
                    <td className="px-4 py-3 text-right text-sm text-slate-300">
                      {m.alertsActioned + m.alertsMissed}
                      {m.deflectionFees > 0 ? (
                        <div className="text-[10px] text-slate-500">
                          {eur(m.deflectionFees)} fees
                        </div>
                      ) : null}
                    </td>
                    <Num className={m.rdr > 0 ? "text-goldbright" : "text-slate-600"}>
                      {m.rdr}
                    </Num>
                    <Num
                      className={
                        m.alertsMissed > 0 ? "text-danger" : "text-slate-600"
                      }
                    >
                      {m.alertsMissed}
                    </Num>
                    <Num>{m.decided}</Num>
                    <Num className="text-slate-400">{m.pending}</Num>
                    <Num className={m.late > 0 ? "text-danger" : "text-slate-400"}>
                      {m.late}
                    </Num>
                    <Num className="text-gold">
                      <Pct value={m.coverage} />
                    </Num>
                    <Num className="text-slate-400">
                      <Pct value={m.rate.processorWinRate} />
                    </Num>
                    <td className="px-4 py-3 text-right font-head text-xl font-semibold text-success">
                      <Pct value={m.rate.winRate} />
                    </td>
                    <Num className="text-slate-400">
                      <Pct value={m.rate.hardWinRate} />
                    </Num>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <FootNote>
          A month&apos;s row is the disputes <em>received</em> that month,
          followed wherever they land — so a recent month stays mostly Pending
          and its rate keeps moving until the cases decide. Decided = Won + Lost
          (the win-rate denominator). Alerts = early alerts received, with what
          they cost; <span className="text-slate-400">Missed</span> = alerts
          whose window expired, so the dispute became a chargeback and was fought
          with the fee already paid. <span className="text-slate-400">Late</span>{" "}
          = submitted after the deadline, or overdue and never submitted — every
          one of these is a same-day RED under the KPI Standard. Coverage =
          answered ÷ received.
        </FootNote>
      </Panel>
    </div>
  );
}

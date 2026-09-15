import { getCases } from "@/lib/data";
import { eur, isOpen } from "@/lib/ops";
import { bucketOf } from "@/lib/winrate";
import type { DisputeCase } from "@/lib/types";
import {
  Chip,
  FootNote,
  HeroCard,
  PageTitle,
  Panel,
  StatCard,
} from "@/components/ui";

export const dynamic = "force-dynamic";

function day(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
  });
}

function outcomeLabel(c: DisputeCase): string {
  if (isOpen(c)) return "still open";
  return `${bucketOf(c.outcome).toLowerCase()} · ${c.outcome}`;
}

export default function AlertsRdr() {
  const cases = getCases();

  const deflections = cases
    .filter((c) => c.deflection)
    .sort(
      (a, b) =>
        new Date(b.deflection!.alertedAt).getTime() -
        new Date(a.deflection!.alertedAt).getTime(),
    );

  const actioned = deflections.filter((c) => c.deflection!.actioned);
  const missed = deflections.filter((c) => !c.deflection!.actioned);
  const rdr = actioned.filter((c) => c.deflection!.channel === "RDR");
  const alerts = actioned.filter((c) => c.deflection!.channel === "Alert");

  const fees = deflections.reduce((s, c) => s + c.deflection!.fee, 0);
  const refundedAway = actioned.reduce((s, c) => s + c.amount, 0);
  const missedFees = missed.reduce((s, c) => s + c.deflection!.fee, 0);
  const missedLost = missed.filter((c) => bucketOf(c.outcome) === "Loss").length;

  return (
    <div className="space-y-6">
      <PageTitle
        title="Alerts / RDR"
        subtitle="Pre-chargeback deflection — disputes settled by Visa RDR or an early alert before they could ever be worked. Card networks only; PayPal disputes never touch these programmes."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <HeroCard
          label="Deflected"
          value={actioned.length}
          sub="chargebacks prevented"
          tone="good"
        />
        <HeroCard
          label="Refunded away"
          value={eur(refundedAway)}
          sub="order value auto-refunded"
          tone="warn"
        />
        <HeroCard
          label="Programme fees"
          value={eur(fees)}
          sub="alerts + RDR, missed ones included"
          tone="warn"
        />
        <HeroCard
          label="Missed alerts"
          value={missed.length}
          sub="window expired → became chargebacks"
          tone={missed.length > 0 ? "bad" : "good"}
        />
      </div>

      <Panel
        title="What deflection is costing"
        subtitle="The trade: every deflected dispute is a chargeback that never counted against the dispute rate — paid for with the order value and a network fee"
        right={<Chip>Excluded from win rate</Chip>}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard
            label="RDR auto-refunds"
            value={rdr.length}
            sub={`${eur(rdr.reduce((s, c) => s + c.amount, 0))} refunded · no human in the loop`}
          />
          <StatCard
            label="Alerts actioned"
            value={alerts.length}
            sub={`${eur(alerts.reduce((s, c) => s + c.amount, 0))} refunded inside the window`}
          />
          <StatCard
            label="Cost of a miss"
            value={eur(missedFees)}
            sub={`${missed.length} fees paid anyway · ${missedLost} then lost`}
            tone={missed.length > 0 ? "bad" : "good"}
          />
        </div>
        <FootNote>
          A deflected dispute can be neither won nor lost, so it is EXCLUDED from
          the win rate exactly like an open case — scoring the team on a dispute
          they never saw is meaningless. It still shows up in the
          processor&apos;s own dashboard number, which is why Operations reports
          Gross and Defended side by side. The real question this page answers is
          whether the fees plus the refunded order value are cheaper than the
          chargebacks and dispute-rate damage they prevent — remember that above
          1.5% (High Tier) every case carries a fee even when won.
        </FootNote>
      </Panel>

      {missed.length > 0 ? (
        <Panel
          title="Missed alerts"
          subtitle="The window expired, the dispute became a real chargeback, and the fee was charged anyway"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-line text-left text-[10px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2">Alerted</th>
                  <th className="px-4 py-2">Case</th>
                  <th className="px-4 py-2">Store</th>
                  <th className="px-4 py-2">Agent</th>
                  <th className="px-4 py-2 text-right">Amount</th>
                  <th className="px-4 py-2 text-right">Fee</th>
                  <th className="px-4 py-2">Ended up</th>
                </tr>
              </thead>
              <tbody>
                {missed.map((c) => (
                  <tr key={c.id} className="border-b border-line/60 last:border-0">
                    <td className="px-4 py-2 text-slate-400">
                      {day(c.deflection!.alertedAt)}
                    </td>
                    <td className="px-4 py-2 text-ice">{c.caseRef}</td>
                    <td className="px-4 py-2 text-slate-300">{c.store}</td>
                    <td className="px-4 py-2 text-slate-400">{c.agent || "—"}</td>
                    <td className="px-4 py-2 text-right text-slate-300">
                      {eur(c.amount)}
                    </td>
                    <td className="px-4 py-2 text-right text-goldbright">
                      {eur(c.deflection!.fee)}
                    </td>
                    <td
                      className={`px-4 py-2 ${
                        bucketOf(c.outcome) === "Loss"
                          ? "text-danger"
                          : bucketOf(c.outcome) === "Win"
                            ? "text-success"
                            : "text-slate-400"
                      }`}
                    >
                      {outcomeLabel(c)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : null}

      <Panel
        title="Deflection log"
        subtitle="Every RDR firing and early alert, newest first"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-line text-left text-[10px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2">Alerted</th>
                <th className="px-4 py-2">Channel</th>
                <th className="px-4 py-2">Rule</th>
                <th className="px-4 py-2">Case</th>
                <th className="px-4 py-2">Store</th>
                <th className="px-4 py-2">Processor</th>
                <th className="px-4 py-2 text-right">Amount</th>
                <th className="px-4 py-2 text-right">Fee</th>
                <th className="px-4 py-2">Refunded</th>
              </tr>
            </thead>
            <tbody>
              {deflections.map((c) => {
                const d = c.deflection!;
                return (
                  <tr key={c.id} className="border-b border-line/60 last:border-0 hover:bg-panel2/60">
                    <td className="px-4 py-2 text-slate-400">{day(d.alertedAt)}</td>
                    <td className="px-4 py-2">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] uppercase tracking-wide ${
                          d.channel === "RDR"
                            ? "bg-gold/15 text-gold"
                            : "bg-panel2 text-slate-300"
                        }`}
                      >
                        {d.channel}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-[11px] text-slate-500">
                      {d.ruleId ?? "—"}
                    </td>
                    <td className="px-4 py-2 text-ice">{c.caseRef}</td>
                    <td className="px-4 py-2 text-slate-300">{c.store}</td>
                    <td className="px-4 py-2 text-slate-400">{c.processor}</td>
                    <td className="px-4 py-2 text-right text-slate-300">
                      {eur(c.amount)}
                    </td>
                    <td className="px-4 py-2 text-right text-goldbright">
                      {eur(d.fee)}
                    </td>
                    <td className="px-4 py-2 text-slate-400">
                      {d.actioned ? (
                        day(d.refundedAt)
                      ) : (
                        <span className="text-danger">window expired</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

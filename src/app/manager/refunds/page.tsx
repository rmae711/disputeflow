import { getCases, now } from "@/lib/data";
import { eur, shortDay } from "@/lib/ops";
import { FootNote, HeroCard, PageTitle, Panel } from "@/components/ui";

export const dynamic = "force-dynamic";

export default function RefundQueue() {
  const cases = getCases();
  const ref = now();

  const withRefund = cases.filter((c) => c.refund);
  const pending = withRefund
    .filter((c) => !c.refund!.paidAt)
    .sort(
      (a, b) =>
        new Date(a.refund!.requestedAt).getTime() -
        new Date(b.refund!.requestedAt).getTime(),
    );
  const paid = withRefund.filter((c) => c.refund!.paidAt);

  const pendingValue = pending.reduce((s, c) => s + c.refund!.amount, 0);
  const paidValue = paid.reduce((s, c) => s + c.refund!.amount, 0);
  const partials = withRefund.filter((c) => c.refund!.kind === "partial");
  const avgRung = partials.length
    ? partials.reduce((s, c) => s + (c.refund!.percent ?? 0), 0) / partials.length
    : null;

  const ageDays = (iso: string) =>
    Math.floor((ref.getTime() - new Date(iso).getTime()) / 86_400_000);

  return (
    <div className="space-y-6">
      <PageTitle
        title="Refund Queue"
        subtitle="What the offer ladder has committed us to paying. A refund the buyer agreed to but never received is a dispute about to be reopened, so the queue is worked oldest first."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <HeroCard
          label="Awaiting payout"
          value={pending.length}
          sub={`${eur(pendingValue)} owed`}
          tone={pending.length > 0 ? "warn" : "good"}
        />
        <HeroCard
          label="Oldest"
          value={
            pending.length ? `${ageDays(pending[0].refund!.requestedAt)}d` : "—"
          }
          sub={
            pending.length
              ? `agreed ${shortDay(pending[0].refund!.requestedAt)}`
              : "nothing waiting"
          }
          tone={
            pending.length && ageDays(pending[0].refund!.requestedAt) > 3
              ? "bad"
              : "good"
          }
        />
        <HeroCard
          label="Paid out"
          value={eur(paidValue)}
          sub={`${paid.length} settled refunds`}
        />
        <HeroCard
          label="Average rung"
          value={avgRung == null ? "—" : `${avgRung.toFixed(0)}%`}
          sub={`${partials.length} partials on the ladder`}
        />
      </div>

      <Panel
        title="Awaiting payout"
        subtitle="Oldest first — these are agreed, not proposed"
      >
        {pending.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            Nothing pending. Every agreed refund has been paid out.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-line text-left text-[10px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2">Agreed</th>
                  <th className="px-4 py-2">Waiting</th>
                  <th className="px-4 py-2">Case</th>
                  <th className="px-4 py-2">Store</th>
                  <th className="px-4 py-2">Agent</th>
                  <th className="px-4 py-2">Kind</th>
                  <th className="px-4 py-2 text-right">Order</th>
                  <th className="px-4 py-2 text-right">Refund</th>
                </tr>
              </thead>
              <tbody>
                {pending.map((c) => {
                  const r = c.refund!;
                  const age = ageDays(r.requestedAt);
                  return (
                    <tr key={c.id} className="border-b border-line/60 last:border-0">
                      <td className="px-4 py-2 text-slate-400">
                        {shortDay(r.requestedAt)}
                      </td>
                      <td
                        className={`px-4 py-2 ${age > 3 ? "text-danger" : "text-slate-400"}`}
                      >
                        {age}d
                      </td>
                      <td className="px-4 py-2 text-ice">{c.caseRef}</td>
                      <td className="px-4 py-2 text-slate-300">{c.store}</td>
                      <td className="px-4 py-2 text-slate-400">
                        {r.requestedBy || "—"}
                      </td>
                      <td className="px-4 py-2 text-slate-300">
                        {r.kind === "partial" ? (
                          <span className="text-gold">{r.percent}% partial</span>
                        ) : (
                          "full refund"
                        )}
                      </td>
                      <td className="px-4 py-2 text-right text-slate-400">
                        {eur(c.amount)}
                      </td>
                      <td className="px-4 py-2 text-right text-goldbright">
                        {eur(r.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <FootNote>
          A partial is a rung on the offer ladder — open at 30–35%, climb only as
          needed, and never bid below the last offer. At claim stage the ceiling
          is 60%: beyond that the partial plus the chargeback fee approaches the
          whole order value, and the China-return response is the better play.
          RDR and alert auto-refunds never appear here — the network pays those
          out itself.
        </FootNote>
      </Panel>
    </div>
  );
}

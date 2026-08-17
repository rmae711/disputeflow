import Link from "next/link";
import { getCases } from "@/lib/data";
import { CURRENT_AGENT } from "@/lib/session";
import { generateInrResponse } from "@/lib/generate";
import { PageTitle, StatCard } from "@/components/ui";

export const dynamic = "force-dynamic";

export default function Evidence() {
  const inr = getCases().filter(
    (c) => c.agent === CURRENT_AGENT && c.caseType === "INR",
  );
  const rows = inr.map((c) => ({ c, g: generateInrResponse(c) }));
  const ready = rows.filter((r) => r.g.supported).length;

  return (
    <div>
      <PageTitle
        title="Evidence"
        subtitle="INR proof-of-delivery readiness. A case is submission-ready when tracking, carrier and a delivery scan are all present."
      />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="INR cases" value={inr.length} />
        <StatCard label="Ready" value={ready} tone="good" />
        <StatCard
          label="Have gaps"
          value={inr.length - ready}
          tone={inr.length - ready > 0 ? "bad" : "good"}
        />
        <StatCard
          label="Buyer confirmation"
          value={rows.filter((r) => r.c.evidence?.buyerConfirmation).length}
        />
      </div>

      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full text-sm">
          <thead className="bg-panel2 text-left text-xs uppercase tracking-wide text-slate-400">
            <tr>
              <th className="px-4 py-2">Case</th>
              <th className="px-4 py-2">Store</th>
              <th className="px-4 py-2">Tracking</th>
              <th className="px-4 py-2">Carrier</th>
              <th className="px-4 py-2">Delivered</th>
              <th className="px-4 py-2">Buyer conf.</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ c, g }) => {
              const e = c.evidence ?? {};
              const cell = (ok: boolean) => (
                <span className={ok ? "text-success" : "text-danger"}>
                  {ok ? "✓" : "✗"}
                </span>
              );
              return (
                <tr key={c.id} className="border-t border-line hover:bg-panel/50">
                  <td className="px-4 py-2 text-gold">{c.caseRef}</td>
                  <td className="px-4 py-2 text-slate-300">{c.store}</td>
                  <td className="px-4 py-2">{cell(!!e.trackingNumber)}</td>
                  <td className="px-4 py-2">{cell(!!e.carrier)}</td>
                  <td className="px-4 py-2">{cell(!!e.deliveredAt)}</td>
                  <td className="px-4 py-2">{cell(!!e.buyerConfirmation)}</td>
                  <td className="px-4 py-2">
                    {g.supported ? (
                      <span className="rounded bg-success/20 px-2 py-0.5 text-xs text-success">
                        ready
                      </span>
                    ) : (
                      <span className="rounded bg-danger/20 px-2 py-0.5 text-xs text-danger">
                        {g.gaps.length} gap{g.gaps.length === 1 ? "" : "s"}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2">
                    <Link
                      href={`/agent/rebuttals?case=${c.id}`}
                      className="text-xs text-gold hover:underline"
                    >
                      Generate →
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

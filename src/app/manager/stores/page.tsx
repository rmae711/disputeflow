import { getCases, now } from "@/lib/data";
import { computeWinRate, inWindow } from "@/lib/winrate";
import { PageTitle, Pct, Section } from "@/components/ui";

export const dynamic = "force-dynamic";

export default function Stores() {
  const cases = getCases();
  const ref = now();
  const storeNames = Array.from(new Set(cases.map((c) => c.store))).sort();

  const rows = storeNames
    .map((store) => {
      const all = cases.filter((c) => c.store === store);
      const inWin = all.filter((c) => inWindow(c, ref));
      return { store, total: all.length, result: computeWinRate(inWin) };
    })
    .sort((a, b) => b.total - a.total);

  return (
    <div>
      <PageTitle
        title="Stores"
        subtitle="Win rate per store (in rolling window). Watch dispute-rate bands — red is >1.5% (High Tier)."
      />
      <Section title="By store">
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full text-sm">
            <thead className="bg-panel2 text-left text-xs uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-2">Store</th>
                <th className="px-4 py-2">Total cases</th>
                <th className="px-4 py-2">Win rate</th>
                <th className="px-4 py-2">Decided (window)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.store} className="border-t border-line hover:bg-panel/50">
                  <td className="px-4 py-2 text-ice">{r.store}</td>
                  <td className="px-4 py-2 text-slate-300">{r.total}</td>
                  <td className="px-4 py-2 text-gold">
                    <Pct value={r.result.winRate} />
                  </td>
                  <td className="px-4 py-2 text-slate-300">
                    {r.result.wins} / {r.result.decided}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}

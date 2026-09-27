"use client";

type Row = {
  agent_id: string; display_name: string | null; work_date: string;
  first_in: string; last_out: string | null; active: boolean;
  net_seconds: number; lunch_seconds: number; break_seconds: number; unpaid_break_seconds: number;
};

const hrs = (s: number) => (Number(s) / 3600).toFixed(2);
const t = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-US", { timeZone: "Asia/Manila", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }) : "";
const esc = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// Client-only CSV export of the attendance rows (detail + per-agent totals).
export default function AttendanceExport({ rows, from, to }: { rows: Row[]; from: string; to: string }) {
  function download() {
    const header = ["Date", "Agent", "Clock in", "Clock out", "Worked hrs (paid)", "Break hrs", "Unpaid break hrs", "Lunch hrs", "Status"];
    const detail = rows.map((r) => [
      r.work_date, r.display_name || "Agent", t(r.first_in), r.active ? "" : t(r.last_out),
      hrs(r.net_seconds), hrs(r.break_seconds), hrs(r.unpaid_break_seconds), hrs(r.lunch_seconds),
      r.active ? "clocked in" : "out",
    ]);

    // per-agent totals
    const tot = new Map<string, { name: string; days: number; net: number; brk: number; unpaid: number; lunch: number }>();
    for (const r of rows) {
      const k = r.agent_id;
      const cur = tot.get(k) ?? { name: r.display_name || "Agent", days: 0, net: 0, brk: 0, unpaid: 0, lunch: 0 };
      cur.days += 1; cur.net += Number(r.net_seconds); cur.brk += Number(r.break_seconds);
      cur.unpaid += Number(r.unpaid_break_seconds); cur.lunch += Number(r.lunch_seconds);
      tot.set(k, cur);
    }
    const totalsHeader = ["Agent", "Days present", "Total worked hrs", "Total break hrs", "Total unpaid break hrs", "Total lunch hrs"];
    const totals = [...tot.values()].sort((a, b) => a.name.localeCompare(b.name))
      .map((v) => [v.name, v.days, hrs(v.net), hrs(v.brk), hrs(v.unpaid), hrs(v.lunch)]);

    const lines: (string | number)[][] = [
      [`Attendance ${from} to ${to}`],
      [],
      header, ...detail,
      [],
      ["PER-AGENT TOTALS"],
      totalsHeader, ...totals,
    ];
    const csv = lines.map((row) => row.map(esc).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `attendance_${from}_to_${to}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <button type="button" onClick={download} disabled={rows.length === 0}
      className="px-3 py-2 rounded-lg bg-surface-container-high border border-outline-variant text-on-surface hover:bg-surface-container-highest text-[13px] font-bold flex items-center gap-1.5 disabled:opacity-50">
      <span className="material-symbols-outlined text-[16px]">download</span>
      Export CSV
    </button>
  );
}

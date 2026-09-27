"use client";

// Client-side CSV export of the month report tables (no server round-trip).
type Row = Record<string, string | number | null>;

export default function ReportExport({ label, filename, rows }: { label: string; filename: string; rows: Row[] }) {
  function download() {
    if (!rows.length) return;
    const cols = Object.keys(rows[0]);
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, "'")}"`;
    const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <button
      type="button"
      onClick={download}
      disabled={!rows.length}
      className="inline-flex items-center gap-1.5 text-[13px] font-bold px-3 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant text-on-surface hover:bg-surface-container-highest transition-all active:scale-95 disabled:opacity-40"
    >
      <span className="material-symbols-outlined text-[16px]">download</span>
      {label}
    </button>
  );
}

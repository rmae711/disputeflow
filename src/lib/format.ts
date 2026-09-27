export type Tone = "primary" | "tertiary" | "error" | "neutral";

export const STATUS_META: Record<string, { label: string; tone: Tone }> = {
  needs_response: { label: "Needs response", tone: "primary" },
  in_progress: { label: "In progress", tone: "primary" },
  submitted: { label: "Submitted", tone: "neutral" },
  won: { label: "Won", tone: "tertiary" },
  lost: { label: "Lost", tone: "error" },
  refunded: { label: "Refunded", tone: "error" },
  closed: { label: "Closed", tone: "neutral" },
  alert: { label: "Alert", tone: "error" },
};

export const dotClass: Record<Tone, string> = {
  primary: "bg-primary",
  tertiary: "bg-tertiary",
  error: "bg-error",
  neutral: "bg-outline",
};

export const textClass: Record<Tone, string> = {
  primary: "text-primary",
  tertiary: "text-tertiary",
  error: "text-error",
  neutral: "text-on-surface-variant",
};

/** Compact duration from seconds: 45s · 12m · 2h 5m · 1d 3h */
export function fmtDuration(sec: number | null | undefined): string {
  if (sec == null || isNaN(Number(sec))) return "—";
  const s = Math.max(0, Math.round(Number(sec)));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) { const mm = m % 60; return mm ? `${h}h ${mm}m` : `${h}h`; }
  const d = Math.floor(h / 24); const hh = h % 24; return hh ? `${d}d ${hh}h` : `${d}d`;
}

export function money(amount: number | null | undefined): string {
  if (amount == null) return "—";
  return amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Human "time to respond" from an ISO deadline. */
export function deadlineLabel(iso: string | null | undefined): {
  text: string;
  tone: Tone;
} {
  if (!iso) return { text: "No deadline", tone: "neutral" };
  const now = Date.now();
  const then = new Date(iso).getTime();
  const ms = then - now;
  const days = Math.ceil(ms / 86_400_000);
  if (ms < 0) return { text: "Overdue", tone: "error" };
  if (days <= 1) return { text: "1 day to respond", tone: "primary" };
  if (days <= 3) return { text: `${days} days to respond`, tone: "primary" };
  return { text: `${days} days`, tone: "neutral" };
}

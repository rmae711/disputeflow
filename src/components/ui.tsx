import Link from "next/link";
import type { ReactNode } from "react";

export function StatCard({
  label,
  value,
  sub,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: "default" | "good" | "bad" | "warn";
}) {
  const toneClass =
    tone === "good"
      ? "text-success"
      : tone === "bad"
        ? "text-danger"
        : tone === "warn"
          ? "text-goldbright"
          : "text-gold";
  return (
    <div className="rounded-lg border border-line bg-panel px-4 py-3">
      <div className="text-[11px] uppercase tracking-wide text-slate-400">
        {label}
      </div>
      <div className={`mt-1 font-head text-2xl font-semibold ${toneClass}`}>
        {value}
      </div>
      {sub ? <div className="mt-0.5 text-xs text-slate-400">{sub}</div> : null}
    </div>
  );
}

export function Pct({ value }: { value: number | null }) {
  if (value == null) return <span className="text-slate-500">—</span>;
  return <span>{value.toFixed(1)}%</span>;
}

export function TargetBadge({
  value,
  target,
}: {
  value: number | null;
  target: number;
}) {
  if (value == null)
    return (
      <span className="rounded bg-slate-700/40 px-2 py-0.5 text-xs text-slate-300">
        no data
      </span>
    );
  const good = value >= target;
  return (
    <span
      className={`rounded px-2 py-0.5 text-xs font-medium ${
        good ? "bg-success/20 text-success" : "bg-danger/20 text-danger"
      }`}
    >
      {good ? "on target" : "below"} · ≥{target}%
    </span>
  );
}

export function PageTitle({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="mb-6">
      <h1 className="font-head text-2xl font-semibold text-ice">{title}</h1>
      {subtitle ? (
        <p className="mt-1 text-sm text-slate-400">{subtitle}</p>
      ) : null}
    </div>
  );
}

export function NavItem({
  href,
  label,
  active,
}: {
  href: string;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={`block rounded-md px-3 py-1.5 text-sm transition ${
        active
          ? "bg-gold/15 text-gold"
          : "text-slate-300 hover:bg-panel hover:text-ice"
      }`}
    >
      {label}
    </Link>
  );
}

export function Section({
  title,
  children,
  right,
}: {
  title: string;
  children: ReactNode;
  right?: ReactNode;
}) {
  return (
    <section className="mb-8">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-head text-sm font-semibold uppercase tracking-wide text-slate-300">
          {title}
        </h2>
        {right}
      </div>
      {children}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Operations dashboard pieces
// ---------------------------------------------------------------------------

export type Tone = "default" | "good" | "bad" | "warn";

const TONE_TEXT: Record<Tone, string> = {
  default: "text-gold",
  good: "text-success",
  bad: "text-danger",
  warn: "text-goldbright",
};

const TONE_STROKE: Record<Tone, string> = {
  default: "#B8A053",
  good: "#2E9E5B",
  bad: "#D24B4B",
  warn: "#E0A030",
};

/** 14-day trend line under a headline number. Flat line when nothing moves. */
export function Sparkline({
  values,
  tone = "default",
}: {
  values: number[];
  tone?: Tone;
}) {
  if (values.length < 2) return null;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const step = 100 / (values.length - 1);
  const y = (v: number) => 22 - ((v - min) / span) * 18;
  const line = values.map((v, i) => `${(i * step).toFixed(2)},${y(v).toFixed(2)}`);
  const stroke = TONE_STROKE[tone];

  return (
    <svg
      viewBox="0 0 100 24"
      preserveAspectRatio="none"
      className="mt-3 h-8 w-full"
      aria-hidden
    >
      <polygon
        points={`0,24 ${line.join(" ")} 100,24`}
        fill={stroke}
        fillOpacity={0.12}
      />
      <polyline
        points={line.join(" ")}
        fill="none"
        stroke={stroke}
        strokeWidth={1.2}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/**
 * Day-on-day movement badge. `goodDirection` says which way is good for this
 * particular metric — overdue falling is a win, open disputes falling is a win,
 * but the badge must never colour a drop green by default.
 */
export function DeltaBadge({
  delta,
  goodDirection = "down",
  display,
}: {
  delta: number;
  goodDirection?: "up" | "down";
  /** Preformatted magnitude, for a delta that carries a unit (e.g. "€128"). */
  display?: string;
}) {
  if (delta === 0) return null;
  const up = delta > 0;
  const good = up ? goodDirection === "up" : goodDirection === "down";
  return (
    <span
      className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
        good ? "bg-success/15 text-success" : "bg-danger/15 text-danger"
      }`}
      title="change since yesterday"
    >
      {up ? "↑" : "↓"} {display ?? Math.abs(delta)}
    </span>
  );
}

/** One of the headline cards across the top of Operations. */
export function HeroCard({
  label,
  value,
  sub,
  tone = "default",
  trend,
  badge,
}: {
  label: string;
  value: ReactNode;
  sub: ReactNode;
  tone?: Tone;
  trend?: number[];
  badge?: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-line bg-panel px-5 py-4">
      <div className="flex items-start justify-between gap-2">
        <div className="text-[11px] uppercase tracking-wide text-slate-400">
          {label}
        </div>
        {badge}
      </div>
      <div
        className={`mt-2 font-head text-4xl font-semibold ${TONE_TEXT[tone]}`}
      >
        {value}
      </div>
      <div className="mt-1 text-xs text-slate-400">{sub}</div>
      {trend ? <Sparkline values={trend} tone={tone} /> : null}
    </div>
  );
}

/** A single figure in the "Today at a glance" band. */
export function GlanceStat({
  label,
  value,
  sub,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  sub: string;
  tone?: Tone;
}) {
  return (
    <div className="px-5 py-4">
      <div className="text-[10px] uppercase tracking-wide text-slate-500">
        {label}
      </div>
      <div
        className={`mt-1 font-head text-2xl font-semibold ${TONE_TEXT[tone]}`}
      >
        {value}
      </div>
      <div className="mt-0.5 text-[11px] text-slate-500">{sub}</div>
    </div>
  );
}

/** Panel with a title/subtitle header — the container for the lower sections. */
export function Panel({
  title,
  subtitle,
  right,
  children,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-line bg-panel px-5 py-4">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="font-head text-base font-semibold text-ice">{title}</h2>
          {subtitle ? (
            <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>
          ) : null}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="rounded border border-line bg-panel2 px-2 py-1 text-[10px] uppercase tracking-wide text-slate-400">
      {children}
    </span>
  );
}

/** One row in the Priority alerts list. */
export function AlertRow({
  href,
  title,
  note,
  level,
}: {
  href: string;
  title: string;
  note: string;
  level: "clear" | "watch" | "urgent";
}) {
  const dot =
    level === "urgent"
      ? "bg-danger"
      : level === "watch"
        ? "bg-success"
        : "bg-slate-500";
  const badge =
    level === "urgent"
      ? "bg-danger/20 text-danger"
      : level === "watch"
        ? "bg-panel2 text-slate-300"
        : "bg-panel2 text-slate-500";
  const rail =
    level === "urgent"
      ? "border-l-danger"
      : level === "watch"
        ? "border-l-success"
        : "border-l-line";

  return (
    <Link
      href={href}
      className={`flex items-center justify-between gap-3 rounded-md border border-line border-l-2 ${rail} bg-panel2 px-4 py-3 transition hover:border-gold/40`}
    >
      <div className="flex items-start gap-3">
        <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
        <div>
          <div className="text-sm font-semibold text-ice">{title}</div>
          <div className="text-[11px] text-slate-400">{note}</div>
        </div>
      </div>
      <span
        className={`rounded px-2 py-0.5 text-[10px] uppercase tracking-wide ${badge}`}
      >
        {level}
      </span>
    </Link>
  );
}

/** Small metric inside the Operational health strip. */
export function MetricTile({
  label,
  value,
  sub,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  tone?: Tone;
}) {
  return (
    <div className="px-4 py-3">
      <div className="text-[10px] uppercase tracking-wide text-slate-500">
        {label}
      </div>
      <div
        className={`mt-1 font-head text-2xl font-semibold ${TONE_TEXT[tone]}`}
      >
        {value}
      </div>
      {sub ? (
        <div className="mt-0.5 text-[11px] text-slate-500">{sub}</div>
      ) : null}
    </div>
  );
}

/** Footnote under a table — where the metric definitions live. */
export function FootNote({ children }: { children: ReactNode }) {
  return (
    <p className="mt-3 text-[11px] leading-relaxed text-slate-500">{children}</p>
  );
}

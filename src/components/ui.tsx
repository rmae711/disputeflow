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

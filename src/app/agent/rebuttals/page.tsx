import Link from "next/link";
import { getCases } from "@/lib/data";
import { CURRENT_AGENT } from "@/lib/session";
import { canGenerate, generateResponse, RESPONSE_CHAR_LIMIT } from "@/lib/generate";
import { PageTitle } from "@/components/ui";
import { ResponseActions } from "@/components/ResponseActions";

export const dynamic = "force-dynamic";

export default function Rebuttals({
  searchParams,
}: {
  searchParams: { case?: string };
}) {
  // Supported types: INR (proof of delivery) and Unauthorized (gateway data).
  const genCases = getCases().filter(
    (c) => c.agent === CURRENT_AGENT && canGenerate(c),
  );
  const selected =
    genCases.find((c) => c.id === searchParams.case) ?? genCases[0];

  return (
    <div>
      <PageTitle
        title="Rebuttals"
        subtitle="Response generator — built from the live case record. Reason code → template, evidence → defense line, missing fields → visible gaps. Supports INR and Unauthorized."
      />

      {genCases.length === 0 ? (
        <div className="rounded-lg border border-line bg-panel px-4 py-8 text-center text-sm text-slate-500">
          No generatable cases (INR / Unauthorized) in your queue.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
          {/* case picker */}
          <div className="space-y-1">
            <div className="mb-1 text-[11px] uppercase tracking-wide text-slate-400">
              Cases ({genCases.length})
            </div>
            {genCases.map((c) => {
              const g = generateResponse(c);
              const active = c.id === selected.id;
              return (
                <Link
                  key={c.id}
                  href={`/agent/rebuttals?case=${c.id}`}
                  className={`block rounded-md border px-3 py-2 text-sm ${
                    active
                      ? "border-gold/50 bg-gold/10"
                      : "border-line bg-panel hover:border-gold/30"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-gold">{c.caseRef}</span>
                    <span
                      className={`h-2 w-2 rounded-full ${
                        g.supported ? "bg-success" : "bg-danger"
                      }`}
                      title={
                        g.supported
                          ? "Core evidence present"
                          : "Missing core evidence"
                      }
                    />
                  </div>
                  <div className="truncate text-xs text-slate-400">
                    {c.caseType} · {c.store} · €{c.amount}
                  </div>
                </Link>
              );
            })}
          </div>

          {/* generated response */}
          <div>
            <GeneratedPanel caseId={selected.id} />
          </div>
        </div>
      )}
    </div>
  );
}

function GeneratedPanel({ caseId }: { caseId: string }) {
  const c = getCases().find((x) => x.id === caseId)!;
  const g = generateResponse(c);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <span className="font-head text-lg text-ice">{c.caseRef}</span>
        <span className="rounded bg-gold/15 px-2 py-0.5 text-xs text-gold">
          {c.caseType}
        </span>
        <span className="text-sm text-slate-400">
          {c.store} · {c.processor} · €{c.amount}
        </span>
        {g.supported ? (
          <span className="rounded bg-success/20 px-2 py-0.5 text-xs text-success">
            core evidence present
          </span>
        ) : (
          <span className="rounded bg-danger/20 px-2 py-0.5 text-xs text-danger">
            core evidence missing
          </span>
        )}
      </div>

      {g.gaps.length > 0 && (
        <div className="mb-3 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
          <span className="font-medium">Evidence gaps:</span> {g.gaps.join(", ")}.
          Close these before submitting — never invent evidence.
        </div>
      )}

      <div className="rounded-lg border border-line bg-ink">
        <div className="flex items-center justify-between border-b border-line px-4 py-2">
          <span className="text-[11px] uppercase tracking-wide text-slate-400">
            Representment text
          </span>
          <span
            className={`text-xs ${
              g.overLimit ? "text-danger" : "text-slate-400"
            }`}
          >
            {g.chars} / {RESPONSE_CHAR_LIMIT} chars
          </span>
        </div>
        <pre className="whitespace-pre-wrap px-4 py-3 font-body text-sm leading-relaxed text-slate-200">
          {g.text}
        </pre>
      </div>

      {/* evidence checklist */}
      <div className="mt-4">
        <div className="mb-2 text-[11px] uppercase tracking-wide text-slate-400">
          Evidence checklist
        </div>
        <ul className="grid gap-1 sm:grid-cols-2">
          {g.evidence.map((item) => (
            <li
              key={item.label}
              className={`flex items-center gap-2 rounded border border-line px-3 py-1.5 text-sm ${
                item.present ? "text-slate-200" : "text-danger"
              }`}
            >
              <span>{item.present ? "✓" : "✗"}</span>
              <span className="flex-1">{item.label}</span>
              {item.detail ? (
                <span className="truncate text-xs text-slate-500">
                  {item.detail}
                </span>
              ) : (
                <span className="text-xs">MISSING</span>
              )}
            </li>
          ))}
        </ul>
      </div>

      <ResponseActions
        text={g.text}
        caseRef={c.caseRef}
        pdfHref={`/api/evidence/${c.id}`}
        hasGaps={g.gaps.length > 0}
      />
    </div>
  );
}

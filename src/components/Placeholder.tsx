import { PageTitle } from "./ui";

export function Placeholder({
  title,
  note,
  phase,
}: {
  title: string;
  note: string;
  phase?: string;
}) {
  return (
    <div>
      <PageTitle title={title} />
      <div className="rounded-lg border border-dashed border-line bg-panel px-6 py-10 text-center">
        {phase ? (
          <div className="mb-2 inline-block rounded bg-gold/15 px-2 py-0.5 text-xs font-medium text-gold">
            {phase}
          </div>
        ) : null}
        <p className="mx-auto max-w-md text-sm text-slate-400">{note}</p>
      </div>
    </div>
  );
}

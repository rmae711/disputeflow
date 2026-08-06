import { Placeholder } from "@/components/Placeholder";
export default function Page() {
  return (
    <Placeholder
      title="Evidence"
      phase="Build phase 3 — evidence-PDF generator"
      note="Will assemble the downloadable evidence PDF from the case record (tracking, gateway data, Klaviyo email-open timestamps) and save it onto the case for the audit trail. Missing fields render as visible gaps like [TRACKING — MISSING]."
    />
  );
}

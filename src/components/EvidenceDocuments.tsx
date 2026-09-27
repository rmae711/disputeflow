"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Doc = { id?: string; filename?: string; url?: string | null; content_type?: string } | null;
type Slot = { key: string; label: string; hint: string };

const SLOTS: Slot[] = [
  { key: "uncategorized_attachment", label: "Supporting evidence", hint: "BOL, proof of delivery, screenshots" },
  { key: "customer_communication_attachment", label: "Customer communication", hint: "emails / chat transcript" },
  { key: "refund_policy_attachment", label: "Refund policy", hint: "Upload your own refund-policy document" },
  { key: "cancellation_policy_attachment", label: "Cancellation policy", hint: "Upload your own cancellation-policy document" },
];

// Upload/replace/remove the four Whop evidence attachment slots. Files upload to
// Whop (via the store's key) and are attached automatically on stage/submit.
export default function EvidenceDocuments({ disputeId, initial }: { disputeId: string; initial: Record<string, Doc> }) {
  const router = useRouter();
  const [docs, setDocs] = useState<Record<string, Doc>>(initial ?? {});
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});

  async function upload(slot: string, file: File) {
    setErr(null);
    if (file.size === 0) { setErr("This file is empty (0 bytes). Re-export it and upload again."); return; }
    if (file.size > 15 * 1024 * 1024) { setErr("File too large (max 15 MB)."); return; }
    // Fast corrupt-PDF pre-check: a real PDF starts with "%PDF".
    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    if (isPdf) {
      const head = new TextDecoder("latin1").decode(new Uint8Array(await file.slice(0, 1024).arrayBuffer()));
      if (!head.includes("%PDF")) { setErr("This file isn't a valid PDF (missing the %PDF header) — it's likely corrupt. Re-export or re-merge it and upload again."); return; }
    }
    setBusy(slot);
    const data_base64 = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
      r.onerror = () => reject(r.error);
      r.readAsDataURL(file);
    });
    const supabase = createClient();
    const { data, error } = await supabase.functions.invoke("whop-file-upload", {
      body: { dispute_id: disputeId, slot, filename: file.name, content_type: file.type, data_base64 },
    });
    setBusy(null);
    if (error || data?.ok === false || data?.error) {
      // Read the real error off error.context (supabase-js nulls data on non-2xx).
      let real = data?.error as string | undefined;
      const ctx = (error as unknown as { context?: { json?: () => Promise<{ error?: string }> } })?.context;
      if (!real && ctx?.json) { try { real = (await ctx.json())?.error; } catch { /* not json */ } }
      setErr(real || error?.message || "Upload failed.");
      return;
    }
    setDocs((d) => ({ ...d, [slot]: data.file }));
    router.refresh();
  }

  async function view(slot: string) {
    setErr(null);
    const supabase = createClient();
    const { data, error } = await supabase.functions.invoke("whop-file-url", { body: { dispute_id: disputeId, slot } });
    if (error || data?.ok === false || !data?.url) { setErr(data?.error || error?.message || "Couldn't open the file."); return; }
    window.open(data.url, "_blank", "noopener");
  }

  async function remove(slot: string) {
    setBusy(slot);
    setErr(null);
    const supabase = createClient();
    const { error } = await supabase.functions.invoke("whop-file-upload", { body: { dispute_id: disputeId, slot, remove: true } });
    setBusy(null);
    if (error) { setErr(error.message); return; }
    setDocs((d) => ({ ...d, [slot]: null }));
    router.refresh();
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-primary">attach_file</span>
        <h2 className="font-headline-md text-body-lg font-bold">Evidence documents</h2>
      </div>
      <div className="glass-card inner-stroke rounded-xl p-5 space-y-3">
        <p className="text-[12px] text-on-surface-variant">
          Attach files to submit with the evidence. They upload to Whop and go out on <span className="text-on-surface">Stage / Submit</span>.
        </p>
        {SLOTS.map((s) => {
          const doc = docs[s.key];
          return (
            <div key={s.key} className="flex items-center justify-between gap-3 py-2 border-t border-outline-variant first:border-t-0">
              <div className="min-w-0">
                <p className="text-body-md text-on-surface font-medium">{s.label}</p>
                {doc?.id ? (
                  <button type="button" onClick={() => view(s.key)} className="text-[12px] text-primary hover:underline truncate inline-flex items-center gap-1 text-left">
                    <span className="material-symbols-outlined text-[14px]">description</span>{doc.filename}
                  </button>
                ) : (
                  <p className="text-[12px] text-on-surface-variant">{s.hint}</p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  ref={(el) => { inputs.current[s.key] = el; }}
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/gif"
                  className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(s.key, f); e.target.value = ""; }}
                />
                {doc?.id && (
                  <button type="button" onClick={() => remove(s.key)} disabled={busy === s.key}
                    className="text-on-surface-variant hover:text-error transition-colors" title="Remove">
                    <span className="material-symbols-outlined text-[18px]">delete</span>
                  </button>
                )}
                <button type="button" onClick={() => inputs.current[s.key]?.click()} disabled={busy === s.key}
                  className="bg-surface-container-high border border-outline-variant text-on-surface px-3 py-2 rounded-lg font-bold text-[13px] flex items-center gap-1.5 hover:bg-surface-container-highest transition-all active:scale-95 disabled:opacity-60">
                  <span className="material-symbols-outlined text-[16px]">{busy === s.key ? "hourglass_empty" : doc?.id ? "swap_horiz" : "upload"}</span>
                  {busy === s.key ? "Uploading…" : doc?.id ? "Replace" : "Upload"}
                </button>
              </div>
            </div>
          );
        })}
        {err && (
          <div className="rounded-lg p-3 flex items-center gap-2 border bg-error/5 border-error/20">
            <span className="material-symbols-outlined text-[18px] text-error">error</span>
            <span className="text-body-md text-error">{err}</span>
          </div>
        )}
      </div>
    </section>
  );
}

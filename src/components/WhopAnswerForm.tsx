"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Editable mirror of the Whop dispute-response form, pre-filled from the captured
// payload. Agents can edit any field; edits persist to external_data.evidence_overrides
// (via save_evidence_overrides) and are what the submit function sends to Whop.

export type WhopAnswer = {
  reason: string | null;
  reason_code: string | null;
  email: string | null;
  customer_name: string | null;
  billing_address: string | null;
  purchase_date: string | null;
  description: string | null;
  access_activity_log: string | null;
  cancellation_policy_disclosure: string | null;
  cancellation_policy_pdf: string | null;
  refund_refusal_explanation: string | null;
  refund_policy_disclosure: string | null;
  refund_policy_pdf: string | null;
  additional_information: string | null;
  attachments: { label: string; filename: string | null; url: string | null }[];
};

// The editable fields, mapped to the Whop API field names used at submit time.
const EDITABLE = [
  ["email", "customer_email_address", "Email", "input"],
  ["customer_name", "customer_name", "Customer name", "input"],
  ["billing_address", "billing_address", "Billing address", "area2"],
  ["purchase_date", "service_date", "Purchase date", "input"],
  ["description", "product_description", "Description", "area"],
  ["access_activity_log", "access_activity_log", "Access activity log", "area"],
  ["cancellation_policy_disclosure", "cancellation_policy_disclosure", "Cancellation policy disclosure", "area"],
  ["refund_refusal_explanation", "refund_refusal_explanation", "Refund refusal explanation", "area"],
  ["refund_policy_disclosure", "refund_policy_disclosure", "Refund policy disclosure", "area"],
  ["additional_information", "notes", "Additional information", "area"],
] as const;

type FieldKey = (typeof EDITABLE)[number][0];

function CopyBtn({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  if (!text?.trim()) return null;
  return (
    <button
      type="button"
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1400); } catch { /* blocked */ }
      }}
      className="inline-flex items-center gap-1 text-[11px] font-label-mono uppercase tracking-wider text-on-surface-variant hover:text-primary transition-colors"
    >
      <span className="material-symbols-outlined text-[15px]">{done ? "check" : "content_copy"}</span>
      {done ? "Copied" : "Copy"}
    </button>
  );
}

function Attachment({ filename, url, label }: { filename: string | null; url: string | null; label: string }) {
  return (
    <div>
      <label className="font-label-mono text-on-surface-variant block mb-2">{label}</label>
      {url ? (
        <a href={url} target="_blank" rel="noopener noreferrer"
           className="flex items-center justify-between rounded-lg border border-[#222222] bg-[#050505] px-4 py-3 hover:bg-surface-container-high/50 transition-colors">
          <span className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-tertiary text-[18px]">description</span>
            <span className="text-on-surface text-body-md truncate">{filename || "Document"}</span>
          </span>
          <span className="material-symbols-outlined text-on-surface-variant text-[18px]">open_in_new</span>
        </a>
      ) : (
        <div className="rounded-lg border border-dashed border-[#222222] px-4 py-3 text-[12px] text-on-surface-variant/50">No file</div>
      )}
    </div>
  );
}

function SectionTitle({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="material-symbols-outlined text-tertiary">{icon}</span>
      <h2 className="font-headline-md text-body-lg font-bold">{children}</h2>
    </div>
  );
}

export default function WhopAnswerForm({ a, disputeId }: { a: WhopAnswer; disputeId: string }) {
  const init: Record<FieldKey, string> = {
    email: a.email ?? "",
    customer_name: a.customer_name ?? "",
    billing_address: a.billing_address ?? "",
    purchase_date: a.purchase_date ?? "",
    description: a.description ?? "",
    access_activity_log: a.access_activity_log ?? "",
    cancellation_policy_disclosure: a.cancellation_policy_disclosure ?? "",
    refund_refusal_explanation: a.refund_refusal_explanation ?? "",
    refund_policy_disclosure: a.refund_policy_disclosure ?? "",
    additional_information: a.additional_information ?? "",
  };
  const [form, setForm] = useState(init);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  function set(k: FieldKey, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
    setDirty(true);
    setSaved(false);
  }

  async function save() {
    setSaving(true);
    setErr(null);
    const overrides: Record<string, string> = {};
    for (const [key, whopName] of EDITABLE) overrides[whopName] = form[key] ?? "";
    const supabase = createClient();
    const { error } = await supabase.rpc("save_evidence_overrides", { p_dispute_id: disputeId, p_overrides: overrides });
    setSaving(false);
    if (error) { setErr(error.message); return; }
    setDirty(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  const inputCls = "w-full bg-[#050505] border border-[#222222] rounded-lg px-4 py-3 text-on-surface text-body-md leading-relaxed focus:border-primary/50 outline-none";

  function EditableField({ k, label, kind }: { k: FieldKey; label: string; kind: string }) {
    const val = form[k];
    return (
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="font-label-mono text-on-surface-variant">{label}</label>
          <CopyBtn text={val} />
        </div>
        {kind === "input" ? (
          <input className={inputCls} value={val} onChange={(e) => set(k, e.target.value)} placeholder="—" />
        ) : (
          <textarea
            className={`${inputCls} resize-y whitespace-pre-wrap`}
            rows={kind === "area2" ? 2 : Math.min(14, Math.max(3, Math.ceil((val.length || 0) / 90) + 1))}
            value={val}
            onChange={(e) => set(k, e.target.value)}
            placeholder="—"
          />
        )}
      </div>
    );
  }

  const editableByKey = Object.fromEntries(EDITABLE.map(([k, , label, kind]) => [k, { label, kind }])) as Record<
    FieldKey, { label: string; kind: string }
  >;

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <SectionTitle icon="person">Customer details</SectionTitle>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <EditableField k="email" {...editableByKey.email} />
          <EditableField k="customer_name" {...editableByKey.customer_name} />
        </div>
        <EditableField k="billing_address" {...editableByKey.billing_address} />
      </section>

      <section className="space-y-4">
        <SectionTitle icon="store">Product details</SectionTitle>
        <EditableField k="purchase_date" {...editableByKey.purchase_date} />
        <EditableField k="description" {...editableByKey.description} />
        <EditableField k="access_activity_log" {...editableByKey.access_activity_log} />
        <EditableField k="cancellation_policy_disclosure" {...editableByKey.cancellation_policy_disclosure} />
        <Attachment label="Cancellation policy" filename={a.cancellation_policy_pdf ? "Cancellation policy" : null} url={a.cancellation_policy_pdf} />
      </section>

      <section className="space-y-4">
        <SectionTitle icon="payments">Refund policy</SectionTitle>
        <EditableField k="refund_refusal_explanation" {...editableByKey.refund_refusal_explanation} />
        <EditableField k="refund_policy_disclosure" {...editableByKey.refund_policy_disclosure} />
        <Attachment label="Refund policy" filename={a.refund_policy_pdf ? "Refund policy" : null} url={a.refund_policy_pdf} />
      </section>

      <section className="space-y-4">
        <SectionTitle icon="add_moderator">Supporting evidence</SectionTitle>
        <div className="space-y-4 relative pl-4 border-l-2 border-[#222222] ml-2">
          {[
            { n: 1, t: "Customer communications", d: "Chats/emails showing the customer was informed before filing." },
            { n: 2, t: "Transaction and order records", d: "The linked order above covers timestamps and order detail." },
            { n: 3, t: "Proof of service / product access", d: "Tracking + delivery on the linked order." },
          ].map((i) => (
            <div key={i.n} className="relative">
              <div className="absolute -left-[25px] top-0 w-4 h-4 rounded-full bg-[#333] flex items-center justify-center">
                <span className="text-[10px] font-bold text-on-surface-variant">{i.n}</span>
              </div>
              <h3 className="font-label-mono text-on-background mb-1">{i.t}</h3>
              <p className="text-on-surface-variant text-body-md opacity-70">{i.d}</p>
            </div>
          ))}
        </div>
        {a.attachments.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {a.attachments.map((f, idx) => <Attachment key={idx} label={f.label} filename={f.filename} url={f.url} />)}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <SectionTitle icon="edit_note">Final details</SectionTitle>
        <EditableField k="additional_information" {...editableByKey.additional_information} />
      </section>

      {/* Save bar */}
      {(dirty || saved || err) && (
        <div className="sticky bottom-4 z-40 flex items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface-container-high/95 backdrop-blur px-4 py-3 shadow-lg">
          <span className="text-body-md text-on-surface-variant">
            {err ? <span className="text-error">{err}</span> : saved ? "Saved — these edits will be sent to Whop." : "You have unsaved edits."}
          </span>
          <button
            type="button"
            onClick={save}
            disabled={saving || !dirty}
            className="bg-primary hover:bg-primary-container text-on-primary px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 active:scale-95 transition-all disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]">{saved ? "check" : "save"}</span>
            {saving ? "Saving…" : saved ? "Saved" : "Save changes"}
          </button>
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import CsFeedback from "@/components/CsFeedback";

type Msg = { role: string; author: string; time: string; body: string; internal?: boolean };
type Ticket = { id: number; subject: string | null; status: string | null; created_at: string | null; url: string; messages: Msg[] };

// Auto-loads the customer's Zendesk conversation for this dispute (by email) and
// lets the agent attach the full transcript into the evidence customer_communication slot.
export default function ZendeskConversation({ disputeId }: { disputeId: string }) {
  const router = useRouter();
  const [state, setState] = useState<"loading" | "done" | "error">("loading");
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [attaching, setAttaching] = useState(false);
  const [attached, setAttached] = useState(false);

  const load = useCallback(async () => {
    setState("loading");
    setErr(null);
    const supabase = createClient();
    const { data, error } = await supabase.functions.invoke("zendesk-fetch", { body: { dispute_id: disputeId } });
    if (error || data?.ok === false) {
      setErr(data?.error || error?.message || "Couldn't reach Zendesk.");
      setState("error");
      return;
    }
    setTickets(data?.tickets ?? []);
    setState("done");
  }, [disputeId]);

  useEffect(() => { load(); }, [load]);

  function transcriptText(): string {
    return tickets.map((t) =>
      `Ticket #${t.id} — ${t.subject ?? "(no subject)"} [${t.status ?? ""}] (${t.created_at ?? ""})\n${t.url}\n` +
      t.messages.map((m) => `[${m.time}] ${m.role.toUpperCase()} (${m.author})${m.internal ? " [internal]" : ""}: ${m.body}`).join("\n")
    ).join("\n\n----------------------------------------\n\n");
  }

  async function attach() {
    setAttaching(true);
    setErr(null);
    const text = transcriptText();
    const data_base64 = btoa(unescape(encodeURIComponent(text)));
    const supabase = createClient();
    const { data, error } = await supabase.functions.invoke("whop-file-upload", {
      body: { dispute_id: disputeId, slot: "customer_communication_attachment", filename: "zendesk-conversation.txt", content_type: "text/plain", data_base64 },
    });
    setAttaching(false);
    if (error || data?.ok === false || data?.error) { setErr(data?.error || error?.message || "Attach failed."); return; }
    setAttached(true);
    router.refresh();
  }

  const totalMsgs = tickets.reduce((n, t) => n + t.messages.length, 0);
  // Agent-side authors from the thread → suggested CS agent(s) to flag (editable).
  const agentAuthors = [
    ...new Set(
      tickets
        .flatMap((t) => t.messages)
        .filter((m) => m.role !== "customer" && !m.internal && m.author)
        .map((m) => m.author.trim())
        .filter(Boolean),
    ),
  ];

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">forum</span>
          <h2 className="font-headline-md text-body-lg font-bold">Customer conversation</h2>
          <span className="text-[12px] text-on-surface-variant">Zendesk</span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {state === "done" && tickets.length > 0 && tickets[0].url && (
            <a href={tickets[0].url} target="_blank" rel="noopener noreferrer"
              title="Open this customer's ticket in Zendesk"
              className="bg-primary/10 text-primary border border-primary/25 px-4 py-2 rounded-lg font-bold text-[13px] flex items-center gap-1.5 hover:bg-primary/20 transition-all active:scale-95">
              <span className="material-symbols-outlined text-[16px]">open_in_new</span>
              Open in Zendesk
            </a>
          )}
          {state === "done" && <CsFeedback disputeId={disputeId} authors={agentAuthors} />}
          {state === "done" && tickets.length > 0 && (
            <button type="button" onClick={attach} disabled={attaching || attached}
              className="bg-surface-container-high border border-outline-variant text-on-surface px-4 py-2 rounded-lg font-bold text-[13px] flex items-center gap-1.5 hover:bg-surface-container-highest transition-all active:scale-95 disabled:opacity-60">
              <span className="material-symbols-outlined text-[16px]">{attached ? "check" : "attach_file"}</span>
              {attached ? "Attached to evidence" : attaching ? "Attaching…" : "Attach transcript"}
            </button>
          )}
        </div>
      </div>

      <div className="glass-card inner-stroke rounded-xl p-5 space-y-4">
        {state === "loading" && <p className="text-body-md text-on-surface-variant">Loading conversation…</p>}
        {state === "error" && <p className="text-body-md text-error">{err}</p>}
        {state === "done" && tickets.length === 0 && (
          <p className="text-body-md text-on-surface-variant">No Zendesk tickets found for this customer&apos;s email.</p>
        )}
        {state === "done" && tickets.length > 0 && (
          <>
            <p className="text-[12px] text-on-surface-variant">{tickets.length} ticket{tickets.length === 1 ? "" : "s"} · {totalMsgs} messages</p>
            <div className="space-y-5">
              {tickets.map((t) => (
                <div key={t.id} className="space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <a href={t.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-body-md text-primary font-semibold hover:underline">
                      #{t.id}<span className="material-symbols-outlined text-[14px]">open_in_new</span>
                    </a>
                    <span className="text-on-surface text-body-md">{t.subject ?? "(no subject)"}</span>
                    <span className="font-label-mono text-[10px] uppercase bg-surface-container-highest text-on-surface-variant px-2 py-0.5 rounded">{t.status}</span>
                  </div>
                  <div className="space-y-2 pl-1">
                    {t.messages.map((m, i) => (
                      <div key={i} className={`rounded-lg p-3 border ${m.role === "customer" ? "bg-primary/5 border-primary/15" : "bg-surface-container/40 border-outline-variant"}`}>
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`text-[11px] font-bold uppercase ${m.role === "customer" ? "text-primary" : "text-on-surface-variant"}`}>{m.role}</span>
                          <span className="text-[11px] text-on-surface-variant">{m.author}</span>
                          {m.internal && <span className="text-[10px] text-error uppercase">internal</span>}
                        </div>
                        <p className="text-body-md text-on-surface whitespace-pre-wrap">{m.body}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

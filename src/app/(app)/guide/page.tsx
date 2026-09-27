import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

function Step({ n, icon, title, children }: { n: number; icon: string; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4">
      <div className="shrink-0 flex flex-col items-center">
        <div className="w-9 h-9 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center font-bold text-primary">{n}</div>
        <div className="flex-1 w-px bg-outline-variant mt-2" />
      </div>
      <div className="pb-8 space-y-2">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary text-[20px]">{icon}</span>
          <h3 className="font-headline-md text-body-lg font-bold text-on-surface">{title}</h3>
        </div>
        <div className="text-body-md text-on-surface-variant space-y-1.5 leading-relaxed">{children}</div>
      </div>
    </div>
  );
}

function Pill({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "primary" | "error" | "amber" | "neutral" }) {
  const cls =
    tone === "primary" ? "bg-primary/15 text-primary border-primary/30"
    : tone === "error" ? "bg-error/10 text-error border-error/30"
    : tone === "amber" ? "bg-[#f5b445]/10 text-[#f5b445] border-[#f5b445]/30"
    : "bg-surface-container-high text-on-surface border-outline-variant";
  return <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[12px] font-bold border ${cls}`}>{children}</span>;
}

export default async function Guide() {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login");

  return (
    <div className="max-w-[820px] mx-auto space-y-8">
      <section className="space-y-1">
        <p className="font-label-mono text-label-mono text-on-surface-variant uppercase">How CaseFlow works</p>
        <h2 className="font-display-lg text-[40px] leading-none text-on-surface font-bold tracking-tight">Agent Guide</h2>
        <p className="text-body-md text-on-surface-variant">Everything you need to answer a dispute, start to finish. Work the case with the <span className="text-primary font-semibold">soonest deadline</span> first.</p>
      </section>

      {/* Workflow */}
      <section className="glass-card inner-stroke rounded-xl p-6">
        <div className="space-y-0">
          <Step n={1} icon="inbox" title="Get your next case">
            <p>Go to <Pill>My Queue</Pill> and hit <Pill tone="primary">Get Next</Pill>. You&apos;ll get your next open case with the nearest deadline — no skipping.</p>
            <p>Cases are also auto-assigned to you each morning. See everything assigned to you under <Pill>Cases</Pill>.</p>
          </Step>

          <Step n={2} icon="person" title="Understand the customer & order">
            <p>At the top of a case you&apos;ll see the <span className="text-on-surface font-semibold">Customer &amp; order</span> — the matched Shopify order, items, and live <span className="text-on-surface font-semibold">tracking status</span>.</p>
            <p>If no order is linked, use <Pill>Link order</Pill> to attach it manually (search by order number).</p>
          </Step>

          <Step n={3} icon="forum" title="Read the customer conversation">
            <p>The <span className="text-on-surface font-semibold">Customer conversation</span> panel pulls the customer&apos;s Zendesk emails automatically. Use <Pill>Attach transcript</Pill> to add it as evidence.</p>
          </Step>

          <Step n={4} icon="auto_awesome" title="Generate the response">
            <p>Click <Pill tone="primary">Generate evidence</Pill> — it writes a first draft of all six rebuttal sections, tailored to the dispute&apos;s reason code and grounded in the store&apos;s real policies.</p>
            <p>Always <span className="text-on-surface font-semibold">read and edit</span> the draft in the answer form so it fits this specific customer.</p>
          </Step>

          <Step n={5} icon="attach_file" title="Attach your documents">
            <p>Under <span className="text-on-surface font-semibold">Evidence documents</span>, upload proof — POD screenshots, tracking, the Zendesk transcript. Need a Bill of Lading? Use the <Pill>BOL Generator</Pill> tab.</p>
          </Step>

          <Step n={6} icon="gavel" title="Submit">
            <p><Pill>Stage to Whop</Pill> pushes your fields to Whop safely — you can re-stage anytime.</p>
            <p><Pill tone="error">Submit to bank</Pill> is <span className="text-error font-semibold">final and cannot be undone</span> — only click it once every field is reviewed.</p>
            <p>Handled it straight in the Whop dashboard instead? Click <Pill>Answered directly in Whop</Pill> so it still counts toward your stats.</p>
          </Step>
        </div>
      </section>

      {/* Extra tools */}
      <section className="space-y-3">
        <h3 className="font-headline-md text-body-lg font-bold text-on-surface">Tools on every case</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <ToolCard icon="sell" title="Tags" body="Label the case (CS error, No tracking, Friendly fraud, etc.) so managers can filter and coach." />
          <ToolCard icon="flag" tone="error" title="Flag CS handling" body="If poor support drove this dispute, flag the CS agent — it posts to Slack and their QA Coach record." />
          <ToolCard icon="paid" title="Record refund" body="Chose to refund instead of fighting? Record it (full/partial + reason). No money moves here — issue the refund in Whop." />
          <ToolCard icon="local_shipping" tone="amber" title="Request cancellation" body="If the parcel hasn't shipped (Info received) on a bad case, ask the supplier to cancel/hold it before it dispatches." />
        </div>
      </section>

      {/* Stats */}
      <section className="glass-card inner-stroke rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">insights</span>
          <h3 className="font-headline-md text-body-lg font-bold text-on-surface">Your stats &amp; KPIs</h3>
        </div>
        <ul className="text-body-md text-on-surface-variant space-y-1.5 list-disc pl-5">
          <li><span className="text-on-surface font-semibold">My Stats</span> shows how many you&apos;ve answered, your average time to answer, win rate, and cases per hour.</li>
          <li>Answer <span className="text-primary font-semibold">25+ cases in a day</span> and you get a shout-out in the team channel the next morning. 🎉</li>
          <li>Both CaseFlow submissions and &quot;Answered in Whop&quot; count toward your numbers.</li>
        </ul>
      </section>

      {/* Golden rules */}
      <section className="rounded-xl border border-error/25 bg-error/5 p-6 space-y-3">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-error">priority_high</span>
          <h3 className="font-headline-md text-body-lg font-bold text-on-surface">Golden rules</h3>
        </div>
        <ul className="text-body-md text-on-surface-variant space-y-1.5 list-disc pl-5">
          <li><span className="text-on-surface font-semibold">Deadline first.</span> Always work the soonest-due case — a missed deadline is an automatic loss.</li>
          <li><span className="text-on-surface font-semibold">Never invent evidence.</span> Only attach real POD, tracking, and conversations.</li>
          <li><span className="text-on-surface font-semibold">Double-check before Submit to bank</span> — it&apos;s final.</li>
          <li>Stuck or unsure? Tag the case and flag it for your manager rather than guessing.</li>
        </ul>
      </section>
    </div>
  );
}

function ToolCard({ icon, title, body, tone = "neutral" }: { icon: string; title: string; body: string; tone?: "error" | "amber" | "neutral" }) {
  const ic = tone === "error" ? "text-error" : tone === "amber" ? "text-[#f5b445]" : "text-primary";
  return (
    <div className="glass-card inner-stroke rounded-xl p-4 space-y-1.5">
      <div className="flex items-center gap-2">
        <span className={`material-symbols-outlined text-[20px] ${ic}`}>{icon}</span>
        <p className="font-bold text-on-surface">{title}</p>
      </div>
      <p className="text-[13px] text-on-surface-variant leading-relaxed">{body}</p>
    </div>
  );
}

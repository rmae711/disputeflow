// Customer + linked Shopify order + tracking, rendered inside a dispute so agents
// don't leave CaseFlow. Data comes pre-matched from disputes.external_data.linked_order
// (built server-side by the order enricher), so this component is pure presentation
// aside from the in-transit "ask supplier to follow up" action.
import SupplierFollowup from "@/components/SupplierFollowup";

export type LinkedOrder = {
  matched: boolean;
  match_confidence?: string;
  customer: {
    name: string | null;
    email: string | null;
    orders_count: number | null;
    ltv: number | null;
    currency: string | null;
  };
  order: {
    name: string | null;            // "#HW1549577"
    shopify_order_id: string | null;
    admin_url: string | null;       // "View in Shopify"
    financial_status: string | null;
    fulfillment_status: string | null;
    total: number | null;
    currency: string | null;
    ordered_at: string | null;      // ISO
    items: { title: string; variant: string | null; price: number | null; quantity: number }[];
  };
  tracking: {
    carrier: string | null;
    number: string | null;
    url: string | null;
    status: string | null;          // "Delivered", "In transit", …
    delivered: boolean;
  } | null;
};

// Which dispute categories care most about which panel section — drives a subtle
// "focus" highlight so the agent's eye lands on what wins THIS dispute.
function focusFor(reasonCode: string | null | undefined): "tracking" | "items" | "order" {
  const r = (reasonCode ?? "").toLowerCase();
  if (/not received|13\.1|c08|4755|4554|non-receipt/.test(r)) return "tracking";
  if (/not as described|unacceptable|defective|13\.3|4853|c31|c32|4553|counterfeit/.test(r)) return "items";
  return "order";
}

function initials(name: string | null, email: string | null): string {
  const base = (name || email || "?").trim();
  const parts = base.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return base.slice(0, 2).toUpperCase();
}

function fmtMoney(v: number | null, ccy: string | null): string {
  if (v == null) return "—";
  return `${v.toFixed(2)} ${ccy || "USD"}`;
}

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// 0..4 filled segments from a carrier status string
function trackingSteps(status: string | null, delivered: boolean): number {
  if (delivered) return 4;
  const s = (status || "").toLowerCase();
  if (/out.?for.?delivery/.test(s)) return 3;
  if (/transit|in.?transit|shipped|departed|arrived/.test(s)) return 2;
  if (/info|label|received|created|pending/.test(s)) return 1;
  return 0;
}

function Pill({ tone, children }: { tone: "ok" | "warn" | "muted"; children: React.ReactNode }) {
  const cls =
    tone === "ok"
      ? "text-primary bg-primary/10 border-primary/25"
      : tone === "warn"
        ? "text-[#f5b445] bg-[#f5b445]/10 border-[#f5b445]/25"
        : "text-on-surface-variant bg-surface-container border-outline-variant";
  return (
    <span className={`font-label-mono text-[11px] uppercase tracking-wider px-2.5 py-1 rounded-full border ${cls}`}>
      {children}
    </span>
  );
}

export default function LinkedOrderPanel({
  data,
  reasonCode,
  disputeId,
}: {
  data: LinkedOrder;
  reasonCode?: string | null;
  disputeId?: string;
}) {
  if (!data?.matched) {
    return (
      <div className="glass-card inner-stroke rounded-xl p-5 flex items-center gap-3">
        <span className="material-symbols-outlined text-on-surface-variant">link_off</span>
        <div>
          <p className="text-on-surface text-body-md font-semibold">No Shopify order linked</p>
          <p className="text-[12px] text-on-surface-variant">Couldn&apos;t match this dispute to an order yet.</p>
        </div>
      </div>
    );
  }

  const { customer, order, tracking } = data;
  const focus = focusFor(reasonCode);
  const steps = tracking ? trackingSteps(tracking.status, tracking.delivered) : 0;
  const fulfilled = (order.fulfillment_status || "").toLowerCase() === "fulfilled";
  const extraItems = Math.max(0, order.items.length - 1);
  const first = order.items[0];

  const ring = (on: boolean) => (on ? "ring-1 ring-primary/40" : "");

  return (
    <div className="glass-card inner-stroke rounded-xl p-5 space-y-5">
      {/* Customer */}
      <div className="flex items-center gap-4">
        <div className="w-14 h-14 rounded-full bg-[#6C5CE7] flex items-center justify-center shrink-0">
          <span className="font-bold text-white text-body-lg">{initials(customer.name, customer.email)}</span>
        </div>
        <div className="min-w-0">
          <p className="text-on-surface font-bold text-body-lg truncate">{customer.name || "—"}</p>
          <p className="text-on-surface-variant text-body-md truncate">{customer.email || "—"}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-outline-variant px-4 py-3">
          <p className="text-on-surface font-bold text-[22px] leading-none">{customer.orders_count ?? "—"}</p>
          <p className="text-[12px] text-on-surface-variant mt-1">Orders</p>
        </div>
        <div className="rounded-lg border border-outline-variant px-4 py-3">
          <p className="text-on-surface font-bold text-[22px] leading-none">{fmtMoney(customer.ltv, customer.currency)}</p>
          <p className="text-[12px] text-on-surface-variant mt-1">LTV</p>
        </div>
      </div>

      {/* Linked order */}
      <div className="border-t border-outline-variant pt-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-label-mono text-[11px] uppercase tracking-wider text-on-surface-variant">Linked order</span>
          {order.admin_url && (
            <a href={order.admin_url} target="_blank" rel="noopener noreferrer"
               className="inline-flex items-center gap-1 text-[12px] text-primary hover:underline">
              View in Shopify <span className="material-symbols-outlined text-[14px]">open_in_new</span>
            </a>
          )}
        </div>

        <div className={`rounded-lg border border-outline-variant p-4 space-y-4 ${ring(focus === "order")}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-on-surface text-body-lg">{order.name || "—"}</span>
            {fulfilled ? <Pill tone="ok">Fulfilled</Pill> : <Pill tone="warn">{order.fulfillment_status || "Unfulfilled"}</Pill>}
          </div>

          {first && (
            <div className={`rounded-lg -m-1 p-1 ${focus === "items" ? "bg-primary/[0.04]" : ""}`}>
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-md bg-surface-container border border-outline-variant flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-on-surface-variant/60 text-[18px]">image</span>
                </div>
                <div className="min-w-0">
                  <p className="text-on-surface text-body-md truncate">{first.title}</p>
                  <p className="text-[12px] text-on-surface-variant">
                    {[first.variant, first.price != null ? fmtMoney(first.price, order.currency) : null].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </div>
              {extraItems > 0 && (
                <p className="text-[12px] text-on-surface-variant mt-2">+{extraItems} more item{extraItems > 1 ? "s" : ""}</p>
              )}
            </div>
          )}

          <div className="border-t border-outline-variant pt-3 space-y-2 text-body-md">
            <Row label="Ordered" value={fmtDate(order.ordered_at)} />
            {tracking?.carrier && (
              <Row label="Carrier" value={`${tracking.carrier}${tracking.number ? ` · ${tracking.number}` : ""}`} truncate />
            )}
            <Row label="Total" value={fmtMoney(order.total, order.currency)} strong />
          </div>
        </div>
      </div>

      {/* Tracking */}
      {tracking && (tracking.number || tracking.status) && (
        <div className={`border-t border-outline-variant pt-4 space-y-3 ${focus === "tracking" ? "" : ""}`}>
          <div className="flex items-center justify-between">
            <span className="font-label-mono text-[11px] uppercase tracking-wider text-on-surface-variant">Tracking</span>
            {tracking.number && <span className="font-label-mono text-[12px] text-on-surface-variant">#{tracking.number}</span>}
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-on-surface font-bold text-body-lg">{tracking.status || (tracking.delivered ? "Delivered" : "In transit")}</p>
              {tracking.carrier && <p className="text-on-surface-variant text-body-md">{tracking.carrier}</p>}
            </div>
            {tracking.delivered ? <Pill tone="ok">Delivered</Pill> : <Pill tone="muted">{tracking.status || "In transit"}</Pill>}
          </div>
          <div className="flex gap-1.5">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={`h-1.5 flex-1 rounded-full ${i < steps ? "bg-primary" : "bg-surface-container-highest"}`} />
            ))}
          </div>
          {tracking.url && (
            <a href={tracking.url} target="_blank" rel="noopener noreferrer"
               className="mt-1 flex items-center justify-between rounded-lg border border-outline-variant px-4 py-3 hover:bg-surface-container-high/60 transition-colors">
              <span className="flex items-center gap-2">
                <span className="w-6 h-6 rounded bg-[#f5a623] flex items-center justify-center text-[10px] font-bold text-black">
                  {(tracking.carrier || "TR").slice(0, 2).toUpperCase()}
                </span>
                <span className="text-on-surface text-body-md">Track on {tracking.carrier || "carrier"}</span>
              </span>
              <span className="material-symbols-outlined text-on-surface-variant text-[18px]">open_in_new</span>
            </a>
          )}

          {/* Not delivered → ping suppliers. Info-received (label made, not shipped)
              on a disputed order → request cancellation; otherwise chase it. */}
          {!tracking.delivered && disputeId && (
            <SupplierFollowup
              disputeId={disputeId}
              kind={/info.?received|label|pending|ready.?for.?pickup|created/.test((tracking.status || "").toLowerCase()) ? "cancel" : "followup"}
              orderName={order.name}
              carrier={tracking.carrier}
              trackingNumber={tracking.number}
              trackingStatus={tracking.status}
            />
          )}
        </div>
      )}
    </div>
  );
}

function Row({ label, value, strong, truncate }: { label: string; value: string; strong?: boolean; truncate?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-on-surface-variant">{label}</span>
      <span className={`${strong ? "font-bold text-on-surface" : "text-on-surface"} ${truncate ? "truncate max-w-[60%]" : ""}`}>{value}</span>
    </div>
  );
}

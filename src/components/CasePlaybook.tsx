"use client";

import { useState } from "react";

// Per-case FAQ / playbook: given the card brand + reason code, tells the agent
// what network this is and exactly how to remedy it. Shown on every dispute.

type Net = "visa" | "mastercard" | "amex" | "discover" | "unknown";
type Cat = "non_receipt" | "not_as_described" | "fraud" | "subscription_cancel" | "credit_not_processed" | "other";

function networkOf(brand: string | null): Net {
  const b = (brand ?? "").toLowerCase();
  if (b.includes("visa")) return "visa";
  if (b.includes("master")) return "mastercard";
  if (b.includes("amex") || b.includes("american")) return "amex";
  if (b.includes("discover")) return "discover";
  return "unknown";
}
function categoryOf(reason: string | null): Cat {
  const r = (reason ?? "").toLowerCase();
  if (!r.trim()) return "other";
  if (/not received|non-?receipt|not delivered|goods and services not received|merchandise\/services not received|4855|13\.1|c08/.test(r)) return "non_receipt";
  if (/not as described|unacceptable|defective|counterfeit|quality|misrepresent|4853|13\.3|c31|c32|4553/.test(r)) return "not_as_described";
  if (/fraud|unauthori|cardholder|card not present|card-absent|10\.4|4837|4863|f29|f24|no cardholder/.test(r)) return "fraud";
  if (/cancel|subscription|recurring|13\.2|13\.7|4841|c28/.test(r)) return "subscription_cancel";
  if (/credit not processed|refund not|not processed|13\.6|4860|c02/.test(r)) return "credit_not_processed";
  return "other";
}

const NET_LABEL: Record<Net, string> = { visa: "Visa", mastercard: "Mastercard", amex: "American Express", discover: "Discover", unknown: "Unknown network" };
const NET_TIP: Record<Net, string> = {
  visa: "Visa weighs proof of delivery + AVS match heavily. For fraud, use Compelling Evidence 3.0 — cite 2+ prior undisputed orders from this same customer (matching device/IP/shipping) to shift liability.",
  mastercard: "Mastercard wants clean, dated documentation. State the reason code clearly and attach the supporting proof.",
  amex: "Amex usually opens as an inquiry first — respond promptly and factually. Amex resolves in the merchant's favor often when you give clear order + delivery + policy proof.",
  discover: "Provide order, delivery, and policy evidence per Discover's requirements and cite the reason code.",
  unknown: "Card brand isn't captured on this case yet — lead with proof of delivery, AVS/address match, and clear policy disclosure.",
};
const CODE: Record<Net, Partial<Record<Cat, string>>> = {
  visa: { non_receipt: "13.1", not_as_described: "13.3", fraud: "10.4", subscription_cancel: "13.2 / 13.7", credit_not_processed: "13.6" },
  mastercard: { non_receipt: "4855", not_as_described: "4853", fraud: "4837", subscription_cancel: "4841", credit_not_processed: "4860" },
  amex: { non_receipt: "C08", not_as_described: "C31 / C32", fraud: "F29 / F24", subscription_cancel: "C28", credit_not_processed: "C02" },
  discover: { non_receipt: "4755", not_as_described: "4553", fraud: "UA", subscription_cancel: "AP", credit_not_processed: "RN2" },
  unknown: {},
};
const CAT: Record<Cat, { title: string; what: string; checklist: string[] }> = {
  non_receipt: {
    title: "Item not received",
    what: "Customer says the parcel never arrived. This is the most winnable type when the item was delivered.",
    checklist: [
      "Proof of delivery: carrier + tracking number + Delivered status",
      "Delivery address matches the cardholder's billing/AVS address",
      "Attach the tracking screenshot / ParcelPanel POD",
      "Order confirmation + fulfilment/dispatch dates",
    ],
  },
  not_as_described: {
    title: "Not as described / defective",
    what: "Customer claims the item differed from the listing or was faulty. Subjective — lean on the listing + return policy.",
    checklist: [
      "Product listing/photos as sold (matches what shipped)",
      "Disclosed return/refund policy + window",
      "Show no valid return was initiated / item never returned",
      "Any customer messages showing use or instructions given",
    ],
  },
  fraud: {
    title: "Fraud / unauthorized",
    what: "Customer claims they didn't authorize the charge. Prove the cardholder made and received the order.",
    checklist: [
      "AVS + CVV match at checkout",
      "Delivery to the cardholder's own billing address",
      "Account / checkout details, device / IP if available",
      "Prior undisputed orders from this customer (Visa CE 3.0)",
    ],
  },
  subscription_cancel: {
    title: "Cancelled recurring — INVALID",
    what: "We don't sell subscriptions — this was a one-time purchase, so a 'cancelled recurring' chargeback is invalid: there is no recurring plan to cancel. Declare the dispute invalid on that basis and prove the single order.",
    checklist: [
      "State plainly: no subscription/recurring billing — this was a one-time purchase",
      "The single order record (one transaction, one shipment)",
      "Proof of delivery of the physical goods",
      "Never restate the 'recurring' framing as if valid",
    ],
  },
  credit_not_processed: {
    title: "Credit not processed",
    what: "Customer says a promised refund wasn't given. Show the policy and what actually happened.",
    checklist: [
      "Refund/return policy",
      "Proof a refund was issued OR was not owed per policy",
    ],
  },
  other: {
    title: "General dispute",
    what: "Reason unclear — argue from the strongest facts you have.",
    checklist: ["Proof of delivery", "Order records + AVS/address match", "Policy disclosure"],
  },
};

export default function CasePlaybook({ cardBrand, reasonCode }: { cardBrand: string | null; reasonCode: string | null }) {
  const [open, setOpen] = useState(true);
  const net = networkOf(cardBrand);
  const cat = categoryOf(reasonCode);
  const code = CODE[net][cat];
  const info = CAT[cat];

  const netChip: Record<Net, string> = {
    visa: "bg-[#1a1f71]/15 text-[#4b57c9] border-[#4b57c9]/30",
    mastercard: "bg-[#eb001b]/10 text-[#f5843b] border-[#f5843b]/30",
    amex: "bg-[#2e77bb]/15 text-[#4cd7f6] border-[#4cd7f6]/30",
    discover: "bg-[#f5b445]/10 text-[#f5b445] border-[#f5b445]/30",
    unknown: "bg-surface-container-high text-on-surface-variant border-outline-variant",
  };

  return (
    <section className="rounded-xl border border-primary/25 bg-primary/[0.05] overflow-hidden">
      <button type="button" onClick={() => setOpen(!open)} className="w-full flex items-center justify-between gap-3 px-5 py-3.5 text-left">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="material-symbols-outlined text-primary">menu_book</span>
          <span className="font-headline-md text-body-lg font-bold text-on-surface">How to win this case</span>
          <span className={`font-label-mono text-[11px] uppercase px-2 py-0.5 rounded border ${netChip[net]}`}>{NET_LABEL[net]}</span>
          <span className="font-label-mono text-[11px] uppercase px-2 py-0.5 rounded border border-outline-variant text-on-surface-variant">{info.title}</span>
          {code && <span className="font-label-mono text-[11px] uppercase px-2 py-0.5 rounded bg-surface-container-high text-on-surface border border-outline-variant">code {code}</span>}
        </div>
        <span className="material-symbols-outlined text-on-surface-variant">{open ? "expand_less" : "expand_more"}</span>
      </button>

      {open && (
        <div className="px-5 pb-5 space-y-4">
          <p className="text-body-md text-on-surface-variant">{info.what}</p>

          <div className="space-y-2">
            <p className="font-label-mono text-[10px] uppercase tracking-wider text-on-surface-variant">To win it — attach / argue</p>
            <ul className="space-y-1.5">
              {info.checklist.map((c) => (
                <li key={c} className="flex items-start gap-2 text-body-md text-on-surface">
                  <span className="material-symbols-outlined text-primary text-[18px] mt-0.5">check_circle</span>
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg bg-surface-container/60 border border-outline-variant p-3 flex items-start gap-2">
            <span className="material-symbols-outlined text-[18px] text-on-surface-variant mt-0.5">credit_card</span>
            <p className="text-[13px] text-on-surface-variant"><span className="font-bold text-on-surface">{NET_LABEL[net]}{code ? ` · ${code}` : ""}:</span> {NET_TIP[net]}</p>
          </div>

          <p className="text-[12px] text-on-surface-variant/80">
            Then: <span className="text-on-surface">Generate evidence</span> → review every field → attach the proof above → <span className="text-on-surface">Stage</span>, then <span className="text-on-surface">Submit to bank</span>.
          </p>
        </div>
      )}
    </section>
  );
}

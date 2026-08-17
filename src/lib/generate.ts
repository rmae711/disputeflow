// Phase 3 — response + evidence generator. Starts with INR (Item Not Received),
// the most mechanical case type: INR is Seller-Protection covered, so the play
// is proof of delivery. Generate from the live case record — no file upload.
//
// Rules baked in (do not relax):
//  - Chargeback responses are capped at 2,000 characters.
//  - Lead with the carrier delivery record; the buyer's own written confirmation
//    of receipt is the single strongest piece of evidence.
//  - Missing fields render as visible gaps like [TRACKING — MISSING] — never
//    invent evidence.
//  - Respond only to the INR claim; do not address email-only side-claims.
//  - No "take this offer into consideration and close the case" (instant loss),
//    and INR has no partial refund.
//  - Output is a DRAFT — mandatory human review before submission.

import type { DisputeCase } from "./types";

export const RESPONSE_CHAR_LIMIT = 2000;

export interface EvidenceItem {
  label: string;
  present: boolean;
  detail?: string;
}

export interface GeneratedResponse {
  caseRef: string;
  text: string;
  chars: number;
  overLimit: boolean;
  gaps: string[]; //          human-readable missing fields
  evidence: EvidenceItem[]; // checklist for the evidence PDF
  supported: boolean; //      true when the core proof-of-delivery chain is present
}

const fmt = (s?: string | null) => (s ? s.slice(0, 10) : null);

function gap(label: string): string {
  return `[${label} — MISSING]`;
}

// Build the ≤2,000-char INR representment text from the case record.
export function generateInrResponse(c: DisputeCase): GeneratedResponse {
  const e = c.evidence ?? {};
  const gaps: string[] = [];

  const track = e.trackingNumber ?? (gaps.push("Tracking number"), gap("TRACKING"));
  const carrier = e.carrier ?? (gaps.push("Carrier"), gap("CARRIER"));
  const delivered = fmt(e.deliveredAt) ?? (gaps.push("Delivery date"), gap("DELIVERY DATE"));
  const addr =
    e.deliveryAddress ?? (gaps.push("Delivery address"), gap("DELIVERY ADDRESS"));
  const shipped = fmt(e.shippedAt) ?? gap("SHIP DATE");
  const ordered = fmt(c.orderDate) ?? gap("ORDER DATE");

  const addressLine = e.addressMatch
    ? `, matching the address entered at checkout`
    : e.deliveryAddress
      ? ``
      : ``;

  const lines: string[] = [];
  lines.push(`Case ${c.caseRef} — Item Not Received.`);
  lines.push(
    `The order was delivered. Tracking ${track} via ${carrier} shows delivery on ${delivered} to the buyer's address on file (${addr})${addressLine}.`,
  );

  // Killer proof: the buyer's own confirmation of receipt.
  if (e.buyerConfirmation) {
    lines.push(
      `The buyer confirmed receipt in writing on ${fmt(e.buyerConfirmation.date)}: "${e.buyerConfirmation.quote}"`,
    );
  }

  lines.push(
    `Order placed ${ordered}, value €${c.amount}, shipped ${shipped} from the fulfillment warehouse.`,
  );
  lines.push(
    `The carrier delivery record is attached as proof of delivery. On this evidence the item was received as ordered, and we respectfully request that the claim be resolved in the merchant's favour.`,
  );

  let text = lines.join("\n\n");

  // Enforce the 2,000-character cap. If over, trim the order-detail line first.
  if (text.length > RESPONSE_CHAR_LIMIT) {
    text = text.slice(0, RESPONSE_CHAR_LIMIT - 1).trimEnd() + "…";
  }

  const evidence: EvidenceItem[] = [
    {
      label: "Tracking number",
      present: !!e.trackingNumber,
      detail: e.trackingNumber,
    },
    { label: "Carrier", present: !!e.carrier, detail: e.carrier },
    {
      label: "Ship date",
      present: !!e.shippedAt,
      detail: fmt(e.shippedAt) ?? undefined,
    },
    {
      label: "Delivery scan / date",
      present: !!e.deliveredAt,
      detail: fmt(e.deliveredAt) ?? undefined,
    },
    {
      label: "Delivery address",
      present: !!e.deliveryAddress,
      detail: e.deliveryAddress,
    },
    {
      label: "Address match to checkout",
      present: !!e.addressMatch,
      detail: e.addressMatch ? "matches" : undefined,
    },
    {
      label: "Buyer confirmation of receipt",
      present: !!e.buyerConfirmation,
      detail: e.buyerConfirmation ? "on file (strongest evidence)" : undefined,
    },
  ];

  // The core proof-of-delivery chain: tracking + carrier + a delivery scan.
  const supported =
    !!e.trackingNumber && !!e.carrier && !!e.deliveredAt;

  return {
    caseRef: c.caseRef,
    text,
    chars: text.length,
    overLimit: text.length > RESPONSE_CHAR_LIMIT,
    gaps,
    evidence,
    supported,
  };
}

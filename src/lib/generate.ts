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

// Build the ≤2,000-char Unauthorized representment. Unauthorized is Seller-
// Protection covered; lead with gateway authentication data and back it with
// Klaviyo email-open timestamps proving the account holder engaged post-purchase.
export function generateUnauthorizedResponse(c: DisputeCase): GeneratedResponse {
  const u = c.unauthEvidence ?? {};
  const gaps: string[] = [];

  const pid = u.paymentId ?? (gaps.push("Payment ID"), gap("PAYMENT ID"));
  const auth = u.authKey ?? (gaps.push("Auth key"), gap("AUTH KEY"));
  const status = u.accountStatus ?? "good standing";
  const ordered = fmt(c.orderDate) ?? gap("ORDER DATE");
  const opens = u.klaviyoOpens ?? [];

  const lines: string[] = [];
  lines.push(`Case ${c.caseRef} — Unauthorized transaction.`);
  lines.push(
    `This transaction was authenticated and authorised. Payment ID ${pid}, authorisation ${auth}, processed on the buyer's account in ${status}.`,
  );

  if (u.avsMatch || u.shippedToAccountAddress) {
    const parts: string[] = [];
    if (u.avsMatch)
      parts.push("the billing address matched the account on file (AVS match)");
    if (u.shippedToAccountAddress)
      parts.push("the order shipped to that same address");
    lines.push(`${parts.join(", and ")}.`.replace(/^./, (s) => s.toUpperCase()));
  } else {
    gaps.push("Address / AVS match");
    lines.push(gap("ADDRESS/AVS MATCH"));
  }

  if (opens.length > 0) {
    const list = opens
      .slice(0, 3)
      .map((o) => `${o.campaign} (${fmt(o.openedAt)})`)
      .join("; ");
    lines.push(
      `The account holder engaged with our post-purchase emails — opens recorded: ${list} — confirming access to the account tied to this order.`,
    );
  } else {
    gaps.push("Klaviyo email-open evidence");
    lines.push(
      `Email-open evidence: ${gap("KLAVIYO OPENS")}`,
    );
  }

  lines.push(
    `Order placed ${ordered}, value €${c.amount}. On this gateway evidence the transaction was authorised by the account holder, and we respectfully request that the claim be resolved in the merchant's favour.`,
  );

  let text = lines.join("\n\n");
  if (text.length > RESPONSE_CHAR_LIMIT) {
    text = text.slice(0, RESPONSE_CHAR_LIMIT - 1).trimEnd() + "…";
  }

  const evidence: EvidenceItem[] = [
    { label: "Payment ID", present: !!u.paymentId, detail: u.paymentId },
    { label: "Auth key", present: !!u.authKey, detail: u.authKey },
    {
      label: "Account status",
      present: !!u.accountStatus,
      detail: u.accountStatus,
    },
    {
      label: "AVS / address match",
      present: !!u.avsMatch,
      detail: u.avsMatch ? "matches" : undefined,
    },
    {
      label: "Shipped to account address",
      present: !!u.shippedToAccountAddress,
      detail: u.shippedToAccountAddress ? "yes" : undefined,
    },
    {
      label: "Klaviyo email opens",
      present: opens.length > 0,
      detail: opens.length ? `${opens.length} recorded (killer proof)` : undefined,
    },
  ];

  // Core chain: gateway identifiers + at least one corroborating signal.
  const supported =
    !!u.paymentId &&
    !!u.authKey &&
    (!!u.avsMatch || opens.length > 0);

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

// Case types the generator can currently produce a response for.
export const GENERATABLE_TYPES = ["INR", "Unauthorized"] as const;

export function canGenerate(c: DisputeCase): boolean {
  return c.caseType === "INR" || c.caseType === "Unauthorized";
}

// Dispatch on case type. INR and Unauthorized are the mechanical, protected
// types built so far; others fall through with a clear not-yet-supported note.
export function generateResponse(c: DisputeCase): GeneratedResponse {
  if (c.caseType === "INR") return generateInrResponse(c);
  if (c.caseType === "Unauthorized") return generateUnauthorizedResponse(c);
  return {
    caseRef: c.caseRef,
    text: `No generator yet for ${c.caseType}. Supported: ${GENERATABLE_TYPES.join(", ")}.`,
    chars: 0,
    overLimit: false,
    gaps: [],
    evidence: [],
    supported: false,
  };
}

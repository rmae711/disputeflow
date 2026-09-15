// DisputeFlow domain model.
// Mirrors the Win Rate Tracker "Case Log" so the platform can replace the sheet.
// Column letters from the tracker are noted for traceability.

export type Processor = "PayPal" | "Whop" | "Shopify";

export type CaseType =
  | "INAD" // Item Not As Described  — not protected
  | "INR" //  Item Not Received      — Seller Protection
  | "CNP" //  Cancelled / refund not processed
  | "Unauthorized" // Seller Protection
  | "Subscription"
  | "Other";

export type DisputeLevel = "Inquiry" | "Claim" | "Chargeback";

// The only gameable field — validated by QA audit + processor reconciliation.
// Grouping into Win / Loss / Excluded is the LOCKED win-rate definition.
export type Outcome =
  // ---- WIN ----
  | "Won"
  | "Cancelled" //           closed after buyer agreed
  | "Offer accepted"
  | "Refunded - customer retracted"
  // ---- LOSS ----
  | "Lost"
  | "Full refund - gave up"
  // ---- EXCLUDED ----
  | "Open" //                open / pending, no decision yet
  | "Refund - genuine cancellation"
  | "Refunded - returned merchandise"
  | "Deflected - auto-refund"; // resolved by RDR / early alert before it could
  //                              ever be worked — see Deflection below

export type WinBucket = "Win" | "Loss" | "Excluded";

// Pre-chargeback deflection.
//
// Visa RDR (Rapid Dispute Resolution, via Verifi) auto-refunds a qualifying
// dispute under a standing rule the moment it is raised. Ethoca / Verifi CDRN
// early alerts instead notify us, leaving a short window to refund before the
// chargeback is raised at all.
//
// Either way the case is resolved without ever being worked, so it can be
// neither won nor lost — it is EXCLUDED from the win rate, exactly like an open
// case, because scoring the team on a dispute they never saw is meaningless.
// It is still real money out, it still carries a network fee, and it still
// keeps a chargeback off the count that drives the dispute-rate band — which is
// the entire reason for paying for the programme.
export type DeflectionChannel =
  | "RDR" //    Visa RDR — auto-refunded by standing rule, no human in the loop
  | "Alert"; // Ethoca / Verifi CDRN — we choose whether to refund in time

export interface Deflection {
  channel: DeflectionChannel;
  alertedAt: string; //    ISO — when the RDR notice / alert landed
  refundedAt?: string; //  ISO — when the deflecting refund settled
  fee: number; //          EUR — network/provider fee, charged either way
  ruleId?: string; //      RDR only — the standing rule that fired
  // Alerts only: refunded inside the window. FALSE means the window expired,
  // the dispute became a real chargeback, and it is fought like any other case
  // — with the alert fee already paid. That is what makes a missed alert
  // expensive, and why it is tracked separately from a late submission.
  actioned: boolean;
}

// Evidence attached to an INR (Item Not Received) case. INR is Seller-Protection
// covered, so the play is proof of delivery — lead with the carrier record, and
// the buyer's own written confirmation of receipt is the single strongest piece.
export interface InrEvidence {
  trackingNumber?: string;
  carrier?: string; //          e.g. GoFo
  shippedAt?: string; //        ISO date
  deliveredAt?: string; //      ISO date — the delivery scan
  deliveryAddress?: string; //  address on the carrier record
  addressMatch?: boolean; //    matches the address entered at checkout
  buyerConfirmation?: {
    date: string;
    quote: string; //           buyer's own words confirming receipt (killer proof)
  };
}

// Evidence for an Unauthorized case. Unauthorized is Seller-Protection covered,
// so the play is gateway authentication data — Payment ID, Auth Key, account
// status, AVS/address match — plus Klaviyo email-open timestamps proving the
// account holder engaged after purchase (the strongest secondary proof).
export interface KlaviyoOpen {
  campaign: string;
  openedAt: string; // ISO datetime
}
export interface UnauthorizedEvidence {
  paymentId?: string;
  authKey?: string;
  accountStatus?: string; //  e.g. "good standing"
  avsMatch?: boolean; //      billing address matched account on file
  shippedToAccountAddress?: boolean;
  klaviyoOpens?: KlaviyoOpen[]; // email-open evidence
}

// A single dispute case = one Case Log row.
export interface DisputeCase {
  id: string;
  customerEmail: string; //   A — identifier across all stores
  caseRef: string; //         B
  receivedAt: string; //      when the dispute notification landed — anchors the
  //                          monthly cohort and the "received today" counters
  submittedAt: string | null; // C — ISO datetime (full timestamp → cases/hour)
  decisionAt: string | null; //  D — ISO date; anchors the win-rate window
  store: string; //           E
  agent: string; //           F
  processor: Processor; //    G
  outcome: Outcome; //        H
  amount: number; //          I — order value (EUR)
  notes?: string; //          J
  caseType: CaseType; //      (feeds strategy; derived reason code)
  level: DisputeLevel;
  firstNotificationEmail?: boolean; // P
  deadline?: string | null; //       S — typed deadline (Submission Rate)
  orderDate?: string | null; //      order placed date (for the response body)
  deflection?: Deflection; //        RDR / early-alert deflection, when one fired
  evidence?: InrEvidence; //         INR evidence (phase 3 generator)
  unauthEvidence?: UnauthorizedEvidence; // Unauthorized evidence (phase 4)
}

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

// A refund the team owes as part of a resolution — the offer ladder's output.
// Logged when the offer is accepted or the case is conceded, and cleared when
// the payout actually leaves. The gap between those two is the Refund Queue.
export interface RefundRequest {
  kind: "partial" | "full";
  amount: number; //     EUR actually refunded
  percent?: number; //   ladder rung for a partial (30 / 35 / 40 / 50 / 60)
  requestedAt: string;
  paidAt?: string; //    unset = still awaiting payout
  requestedBy: string; // the agent who agreed it
}

// A standing RDR rule. RDR only fires where a rule says it should, so these are
// the switch that decides which disputes are bought off automatically and which
// ones the team gets to fight. A rule that is too wide quietly auto-refunds
// cases the team would have won; that trade-off is the whole point of managing
// them, and is what the rules screen measures.
export interface RuleScope {
  stores?: string[]; //      empty = every store on the processor
  caseTypes?: CaseType[]; // empty = every dispute reason
  maxAmount?: number; //     EUR — only auto-refund at or below this order value
  minAmount?: number; //     EUR — and at or above this one
}

export interface RdrRule {
  id: string;
  name: string;
  processor: Processor; //  card networks only — never PayPal
  scope: RuleScope;
  feePerFire: number; //    EUR charged by the network each time it resolves
  monthlyCap?: number; //   stop firing after this many deflections in a month
  status: "active" | "paused" | "draft";
  priority: number; //      lower number wins when several rules match
  note?: string;
  createdBy: string;
  updatedAt: string;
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
  refund?: RefundRequest; //         refund owed / paid as part of the resolution
  evidence?: InrEvidence; //         INR evidence (phase 3 generator)
  unauthEvidence?: UnauthorizedEvidence; // Unauthorized evidence (phase 4)
}

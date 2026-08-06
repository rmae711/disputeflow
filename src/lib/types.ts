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
  | "Refunded - returned merchandise";

export type WinBucket = "Win" | "Loss" | "Excluded";

// A single dispute case = one Case Log row.
export interface DisputeCase {
  id: string;
  customerEmail: string; //   A — identifier across all stores
  caseRef: string; //         B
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
}

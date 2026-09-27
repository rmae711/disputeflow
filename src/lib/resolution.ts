// Shared labels for Whop Resolution Center cases.
export const ISSUE_LABEL: Record<string, string> = {
  unauthorized_transaction: "Unauthorized transaction",
  significantly_not_as_described: "Not as described",
  product_unacceptable: "Product unacceptable",
  item_not_received: "Item not received",
  forgot_to_cancel: "Forgot to cancel",
};

export const STATUS_LABEL: Record<string, { label: string; tone: "warn" | "ok" | "bad" | "neutral" }> = {
  merchant_response_needed: { label: "Needs response", tone: "warn" },
  merchant_won: { label: "Won", tone: "ok" },
  customer_won: { label: "Lost", tone: "bad" },
  under_platform_review: { label: "Under review", tone: "neutral" },
};

// The pricing contract's tiers, as data — the one place the numbers live, so
// GET /api/pay/plan and the pricing page can never drift apart. Selling is
// paused at this launch (free-first): the site takes no payments and shows no
// buy controls, so no products are registered with the provider yet; when the
// owner turns sales on, checkout reads these same tiers.
export const CURRENCY = "USD";

export const PLANS = [
  {
    key: "free",
    label: "Free",
    price_usd: 0,
    billing_period: "monthly",
    converts: "unlimited",
    ai_rewrites: 0,
    notes: "In-browser conversion, no account, no counter.",
  },
  {
    key: "pro-monthly",
    label: "Pro",
    price_usd: 9.0,
    billing_period: "monthly",
    converts: "unlimited",
    ai_rewrites: 20,
    intro_price_usd: 4.5,
    intro_note: "First month $4.50 for first-time customers",
    notes: "Cloud AI rewrite of your wording — 20 rewrites a month.",
  },
  {
    key: "pro-yearly",
    label: "Pro (yearly)",
    price_usd: 84.0,
    billing_period: "yearly",
    monthly_equivalent_usd: 7.0,
    converts: "unlimited",
    ai_rewrites: 20,
    notes: "The same 20 rewrites a month, billed yearly.",
  },
  {
    key: "pass-72h",
    label: "72-Hour Pass",
    price_usd: 7.0,
    billing_period: "one-time",
    window_hours: 72,
    auto_renews: false,
    converts: "unlimited",
    ai_rewrites: 12,
    notes: "12 AI rewrites over 3 days; never auto-renews.",
  },
];

export function planByKey(key) {
  return PLANS.find((plan) => plan.key === key) ?? null;
}

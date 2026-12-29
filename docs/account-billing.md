# Account and billing integration

The code is disabled for sales until all required bindings are present and
SHIPSITE_SALES_ENABLED is 1. Production requires WAFFO_MODE=prod and preview
requires WAFFO_MODE=test. Google sign-in can be enabled independently.

## Configuration

- Create or verify a Google OAuth web client for this site. Register the exact
  callback `<site origin>/api/auth/google/callback`. Bind
  GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET as Worker secrets.
  NEXT_PUBLIC_SITE_URL must match the public HTTPS origin.
- Apply D1 migrations including 0003_account_billing.sql to the intended
  database. Preview and production have separate databases. Check the target
  before running `wrangler d1 migrations apply DB --remote --env preview`.
- Configure the matching Waffo store and environment. Bind
  WAFFO_MERCHANT_ID, WAFFO_PRIVATE_KEY, WAFFO_STORE_ID, WAFFO_MODE,
  WAFFO_PRODUCT_MAP and WAFFO_INTRO_COUPON_ID. The SDK includes the platform's
  environment-specific webhook public keys. WAFFO_WEBHOOK_PUBLIC_KEY can
  override the production key if the platform rotates it.
  The map is JSON keyed by pro-monthly, pro-yearly and pass-72h, with each
  value a distinct provider product ID. Verify prices, billing periods,
  currency and the coupon's first-customer eligibility and first-month
  duration in the provider dashboard. Never place private keys in Git.
- Configure the matching signed webhook at
  `<site origin>/api/pay/webhook`. Subscribe to order.completed,
  subscription.activated, subscription.renewed, subscription.recovered,
  subscription.payment_succeeded, subscription.canceled and refund.succeeded.
- Bind DEEPSEEK_API_KEY for cloud rewrites. Set SHIPSITE_SALES_ENABLED only
  after test-mode end-to-end verification and explicit production approval.

## Verification and limitations

Run `node --test tests/account-billing.test.mjs`, TypeScript, the production
build and `node scripts/acceptance.mjs` with NEXT_PUBLIC_BUILD_ENV=production.
The tests use a local SQLite adapter and simulated Google responses and
signed webhooks. They do not establish that external credentials work.

In test mode verify a real Google callback, checkout, renewal, cancellation,
refund, portal and quota enforcement. Reconcile pending orders and unmatched
webhooks against the provider dashboard. Refunds suspend access, including
partial refunds, pending manual reconciliation. Cancellations retain access
until the paid period ends. Monthly rewrite quotas reset on the UTC calendar
month. A pass has a lifetime allowance within its 72-hour window.

Production migration, binding changes, deployment and real transactions each
require the appropriate authorization. Keep the sales switch off until the
provider product mappings and webhook deliveries are verified.

Provider references
- https://docs.waffo.ai/checkout/checkout-flow
- https://docs.waffo.ai/guides/webhooks
- https://docs.waffo.ai/guides/customer-portal-sso

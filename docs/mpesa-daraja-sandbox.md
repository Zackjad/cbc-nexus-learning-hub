# M-Pesa Daraja setup

The Premium checkout uses server-side Supabase Edge Functions. The STK Push
amount is fixed at KSh 100 on the server; membership duration is read from
`platform_settings`. Browser input cannot change the charged amount. Premium is
activated only after the callback is checked against the saved transaction and
Daraja's STK query API.

## Choose the Daraja environment

Set these in Lovable Cloud Secrets. The environment is required and must be set
explicitly; the app will not silently choose sandbox or production.

- `MPESA_ENV` — `live` for live payments, or `sandbox` for testing
- `MPESA_CONSUMER_KEY` — the key for the Daraja app in the selected environment
- `MPESA_CONSUMER_SECRET` — the matching Daraja app secret
- `MPESA_PASSKEY` — the Lipa Na M-Pesa Online passkey for the shortcode
- `MPESA_CALLBACK_TOKEN` — a securely generated random value of at least 32 characters

Set `MPESA_SHORTCODE` to your shortcode in the selected environment. The
current request type is `CustomerPayBillOnline`, so use a PayBill shortcode.
Do not paste credentials into chat, source code, or client-side environment
variables. Production credentials and shortcodes must come from the business's
approved Safaricom Daraja account.

The callback URL is generated from `SUPABASE_URL` and protected with
`MPESA_CALLBACK_TOKEN`; do not add a separate callback URL secret. Ensure the
production Daraja app is enabled for Lipa Na M-Pesa Online and accepts that
public HTTPS callback URL. `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are
provided to Supabase Edge Functions by the project runtime; keep the service
role key server-side.

## Deploy and verify

In the Lovable project chat, ask Lovable to deploy `mpesa-stk` and
`mpesa-callback` to this project's built-in backend. You can inspect their
deployment status under **More → Database → Manage → Edge functions**. The STK
function requires an authenticated user; the callback is public to Daraja but
rejects requests without the callback token. Confirm the existing
`platform_settings`, `mpesa_transactions`, and `subscriptions` schema and their
row-level security policies are deployed before testing.

After adding or changing secrets in **More → Secrets**, deploy the functions
and publish the app. For live payments, first confirm Safaricom has enabled
your Daraja app and shortcode for live STK Push. Then make a KSh 100 payment
with an authorized test phone, confirm the callback arrives, and check the
Premium page's payment history and membership expiry. Never simulate successful
payments or manually activate Premium to test the flow.

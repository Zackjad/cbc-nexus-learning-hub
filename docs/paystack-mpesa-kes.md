# Paystack M-Pesa (KES)

The Premium checkout starts a Paystack M-Pesa charge on the server for KSh 100
(10,000 KES cents). The customer phone is normalized to `+254...` and sent to
Paystack with the `mpesa` mobile-money provider. Premium is granted only after
the signed `charge.success` webhook is checked against Paystack's transaction
verification API.

## Server secrets

Set these in Lovable Cloud Secrets:

- `PAYSTACK_ENV` — `live` for production or `test` for a non-production deployment
- `PAYSTACK_SECRET_KEY` — the matching secret key (`sk_live_` or `sk_test_`)
- `PAYSTACK_WEBHOOK_SECRET` — the Paystack webhook signing secret beginning
  with `whsec_`

Never put either secret in browser code or paste it into chat. Paystack's API
secret key stays on the server. Use a live KES-enabled Paystack account for
production and matching test-mode keys for non-production.

## Webhook and deployment

Set the Paystack dashboard webhook URL to:

`https://<your-project-ref>.supabase.co/functions/v1/paystack-webhook`

Deploy `mpesa-stk` with JWT verification enabled and `paystack-webhook` with JWT
verification disabled. The webhook still verifies Paystack's timestamped
`Paystack-Signature` against the raw request body, then calls Paystack's verify
transaction endpoint before changing payment or Premium records. Configure the
webhook signing secret for the same live Paystack environment as the API key.

Remove the old `mpesa-callback` Daraja function after switching the webhook
URL. Confirm the existing `mpesa_transactions`, `subscriptions`, and
`platform_settings` schema and their row-level security policies are deployed.

## Live payment verification

The function rejects keys whose prefix does not match `PAYSTACK_ENV` and only
accepts verified transactions from that same Paystack environment. Test with
test keys and a non-production backend first. For live use, set `PAYSTACK_ENV`
to `live`, configure matching live credentials and webhook signing secret,
publish, make a KSh 100 M-Pesa payment with an authorized phone, confirm the
`charge.success` webhook arrives, and verify the ledger and Premium expiry
update only after Paystack confirms the transaction.

Paystack API references:

- [M-PESA / mobile-money charge](https://paystack.com/docs/payments/payment-channels/#mobile-money)
- [KES supported currency and subunits](https://paystack.com/docs/api/#supported-currency)
- [Webhook signature validation](https://paystack.com/docs/payments/webhooks/)
- [Transaction verification](https://paystack.com/docs/api/transaction/#verify)

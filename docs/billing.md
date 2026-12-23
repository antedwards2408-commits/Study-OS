# Billing (Paddle Billing, one-time passes)

Study-OS sells NCLEX-RN access as **one-time, time-boxed passes** (no subscriptions).
Paddle Billing is the merchant of record (it collects tax/VAT and handles invoices and refunds).
All Paddle calls use plain `fetch` against the v1 API; there is no Paddle SDK dependency.

## Plans

| Plan | Days | Standard | Regional |
| --- | --- | --- | --- |
| `free` | – | $0 | $0 |
| `pass_30` | 30 | $39 | $19 |
| `pass_90` | 90 | $79 | $39 |
| `pass_180` | 180 | $119 | $59 |

- **Free tier:** 50 answered questions per calendar month (UTC), counted from `attempts`.
- **Paid passes:** every pass includes every feature; passes differ only in length and price.
- **Regional countries:** `PH IN NG KE NP PK BD GH ZW UG VN ID LK EG` (`REGIONAL_COUNTRIES` in `src/lib/billing/pricing.ts`).
- "Free" means *no active entitlement* (see `docs/exam-prep-contract.md`).

## Code map

| File | Purpose |
| --- | --- |
| `src/lib/billing/pricing.ts` | `PLANS`, `priceFor`, `isRegionalCountry`, `countryFromHeaders`. Pure, client-safe. |
| `src/lib/billing/access.ts` | `getAccess(supabase, userId)` → plan, `endsAt`, monthly usage, `canAnswer`. Server-only. |
| `src/lib/billing/paddle.ts` | Paddle API base URL, price-id env lookup, `paddleFetch`, `verifyPaddleSignature`. Server-only. |
| `src/lib/supabase/admin.ts` | Service-role client (`createAdminClient`). Server-only; bypasses RLS. |
| `src/app/api/billing/checkout/route.ts` | `POST {plan}` → `{url}` (Paddle hosted checkout). |
| `src/app/api/billing/webhook/route.ts` | Paddle notification destination; grants entitlements. |

### Gating answers

```ts
import { getAccess } from "@/lib/billing/access";
const access = await getAccess(supabase, user.id);   // cookie-authenticated server client
if (!access.canAnswer) return { error: "free_limit_reached" };
```
`endsAt` is the end of *contiguous* paid access: a pass bought while another is active is
queued to start when the current one ends, and `endsAt` reflects the later date.

## Environment variables

| Name | Required | Notes |
| --- | --- | --- |
| `PADDLE_API_KEY` | yes | Server-side API key (Paddle → Developer tools → Authentication). Unset → checkout returns `503 {error:"billing_not_configured"}`. Needs read+write on transactions, read on addresses. |
| `PADDLE_ENV` | no | `production` uses `api.paddle.com`; anything else (default) uses `sandbox-api.paddle.com`. |
| `PADDLE_WEBHOOK_SECRET` | yes | Secret key of the notification destination (Developer tools → Notifications). |
| `PADDLE_CHECKOUT_URL` | no | Page on an approved domain that loads Paddle.js. If unset, Paddle's **default payment link** is used (must be configured in Checkout settings, otherwise checkout returns `502 checkout_unavailable`). |
| `PADDLE_PRICE_PASS_30_STANDARD` | yes | Paddle price id (`pri_…`), one-time, USD 39 |
| `PADDLE_PRICE_PASS_30_REGIONAL` | yes | USD 19 |
| `PADDLE_PRICE_PASS_90_STANDARD` | yes | USD 79 |
| `PADDLE_PRICE_PASS_90_REGIONAL` | yes | USD 39 |
| `PADDLE_PRICE_PASS_180_STANDARD` | yes | USD 119 |
| `PADDLE_PRICE_PASS_180_REGIONAL` | yes | USD 59 |
| `TRUST_CF_IPCOUNTRY` | no | Set to `true` only when the app sits behind Cloudflare. Otherwise `cf-ipcountry` is ignored (a client could forge it); `x-vercel-ip-country` is always trusted. |
| `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN` | for the pricing page | Client-side token (`test_…` / `live_…`, Developer tools → Authentication) used by the pricing page to initialise Paddle.js and open the checkout for `?_ptxn=…`. Safe to expose. |
| `NEXT_PUBLIC_PADDLE_ENV` | for the pricing page | `sandbox` or `production`; passed to `Paddle.Environment.set()` on the client. Keep in step with `PADDLE_ENV`. |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Used by the webhook to write `entitlements`, and by exam practice to read answer keys and write sessions, attempts and review cards (required once migration 0006 has run). Never expose to the browser. |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Already required by the app. |

A missing price variable for the requested plan/tier also returns `503 billing_not_configured`.

## Paddle setup

1. Create a Paddle **sandbox** account. In *Catalog → Products* create one product per pass
   (e.g. "NCLEX-RN 30-day pass"), each with two **one-time** USD prices (standard and regional).
   Copy the six `pri_…` ids into the env vars above.
2. *Checkout → Checkout settings*: set a **default payment link** (a page of this site that
   loads Paddle.js, e.g. `/pricing`) and add the domain to approved domains. Paddle appends
   `?_ptxn=txn_…`; that page must initialise Paddle.js so the overlay opens for the transaction.
   (Building that page is part 2 of the paywall work.)
3. *Developer tools → Notifications*: add a destination `https://<your-host>/api/billing/webhook`
   subscribed to `transaction.completed`, `adjustment.created` and `adjustment.updated`. Copy its secret key to `PADDLE_WEBHOOK_SECRET`.
4. *Developer tools → Authentication*: create an API key → `PADDLE_API_KEY`.

## Flow

1. Client `POST /api/billing/checkout` with `{ "plan": "pass_90" }` (user must be signed in, else `401`).
2. The server picks the standard or regional price from the visitor's IP country
   (`x-vercel-ip-country`, then `cf-ipcountry` if `TRUST_CF_IPCOUNTRY=true`), creates a Paddle transaction with
   `custom_data: { userId, plan }` and returns `{ url }`. Redirect the browser there.
3. After payment Paddle sends `transaction.completed`. The webhook:
   - verifies `Paddle-Signature` (`ts=…;h1=…`): HMAC-SHA256 of `"<ts>:<raw body>"`, timing-safe
     compare, rejects timestamps older/newer than 5 minutes (`401 invalid_signature`);
   - derives the plan from the **price id** (custom_data `plan` is only cross-checked);
   - for a regional price, fetches the billing address (`GET /transactions/{id}?include=address`);
     if the billing country is **not** regional it still grants (we never take money without
     granting access) and logs a structured warning (see below);
   - inserts an `entitlements` row (`source='consumer'`, `external_ref=<txn id>`) starting at
     the later of now and the end of the user's current paid access, lasting the plan's days.
     Re-deliveries are no-ops thanks to the unique `(source, external_ref)` index.
4. On `adjustment.created` / `adjustment.updated` with `action` = `refund` or `chargeback` and
   `status` = `approved`, the entitlement with `source='consumer'` and
   `external_ref = adjustment.transaction_id` is ended now (`ends_at = now()`); a pass that was
   queued to start later is moved to an already-ended window so it never activates. Rows that
   already ended are left alone, so redeliveries are no-ops. Note: **partial refunds also revoke**
   (Paddle reports them as `action: refund`); `chargeback_reverse`, `credit` and pending/rejected
   adjustments are ignored — restore access manually if a chargeback is reversed.
5. Other event types are acknowledged with `200` and ignored.

Response codes from the webhook: `200` handled or deliberately ignored (Paddle stops retrying),
`401` bad signature, `5xx` transient errors (Paddle retries with backoff).

### Regional price paid from a non-regional billing country

Access is granted as normal, and the webhook logs one JSON line for review:
```json
{"tag":"billing.regional_country_mismatch","transactionId":"txn_…","userId":"…","plan":"pass_90","billingCountry":"US"}
```
Search logs for `billing.regional_country_mismatch` to spot abuse (e.g. VPN users). The
entitlement row is identical to any other (`external_ref` = the transaction id), so it can be
found and, if you decide to, ended or refunded manually.

**Preferred future approach:** use **one Paddle price per plan** with `unit_price_overrides`
for the regional countries. Paddle then charges the regional amount only when the customer's
billing address is in one of those countries, so the mismatch can't happen and the
`*_REGIONAL` price variables go away.

### Known issues

- **Concurrent purchases:** the start date is computed from the user's current paid end
  before the insert. If two *different* purchases by the same user are processed at the same
  moment, both can start at the same time and overlap instead of queueing (the user loses up
  to one pass length). This needs two checkouts completed within a second or so and is
  accepted for now; fix manually by shifting the later row's `starts_at`/`ends_at`.
- **Refund delivered before completion:** if an approved refund arrives before the
  `transaction.completed` webhook is processed, nothing is revoked and the later completion
  grants access. Paddle sends these minutes apart at minimum, so this should not happen in practice.

## Testing locally (sandbox)

1. Put sandbox values in `.env.local` (never commit real keys).
2. Expose the dev server: e.g. `cloudflared tunnel --url http://localhost:3000` or `ngrok http 3000`,
   and point the sandbox notification destination at `<tunnel>/api/billing/webhook`.
3. Sign in, then:
   ```js
   await fetch("/api/billing/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan: "pass_30" }) }).then(r => r.json())
   ```
   Open the returned URL and pay with Paddle's test card `4242 4242 4242 4242`, any future
   expiry, CVC `100`.
4. Check `select * from entitlements order by created_at desc limit 5;` — a row with
   `external_ref = 'txn_…'` should appear. Use *Notifications → Replay* in Paddle to confirm
   the second delivery does not create a duplicate.
5. To test regional pricing without a VPN, send a fake geo header to the checkout route:
   `curl -X POST -H 'x-vercel-ip-country: PH' -H 'Cookie: <session cookies>' -H 'Content-Type: application/json' -d '{"plan":"pass_30"}' http://localhost:3000/api/billing/checkout`.
   (On Vercel the platform overwrites this header, so it cannot be spoofed in production.)
   Then complete checkout with a Philippine billing address (granted, no warning) or a US
   address (granted, plus a `billing.regional_country_mismatch` warning in the logs).
6. Refund the transaction in the sandbox dashboard; once the adjustment is approved, the
   entitlement's `ends_at` should be set to the time the webhook ran.

Signature check without Paddle (bash):
```bash
BODY='{"event_type":"ping"}'; TS=$(date +%s)
SIG=$(printf '%s:%s' "$TS" "$BODY" | openssl dgst -sha256 -hmac "$PADDLE_WEBHOOK_SECRET" -hex | sed 's/^.* //')
curl -X POST -H "Paddle-Signature: ts=$TS;h1=$SIG" -d "$BODY" http://localhost:3000/api/billing/webhook
# → {"ok":true,"ignored":"ping"}
```

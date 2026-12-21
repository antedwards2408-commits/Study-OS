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
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Used only by the webhook to write `entitlements`. Never expose to the browser. |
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
   subscribed to at least `transaction.completed`. Copy its secret key to `PADDLE_WEBHOOK_SECRET`.
4. *Developer tools → Authentication*: create an API key → `PADDLE_API_KEY`.

## Flow

1. Client `POST /api/billing/checkout` with `{ "plan": "pass_90" }` (user must be signed in, else `401`).
2. The server picks the standard or regional price from the visitor's IP country
   (`x-vercel-ip-country`, then `cf-ipcountry`), creates a Paddle transaction with
   `custom_data: { userId, plan }` and returns `{ url }`. Redirect the browser there.
3. After payment Paddle sends `transaction.completed`. The webhook:
   - verifies `Paddle-Signature` (`ts=…;h1=…`): HMAC-SHA256 of `"<ts>:<raw body>"`, timing-safe
     compare, rejects timestamps older/newer than 5 minutes (`401 invalid_signature`);
   - derives the plan from the **price id** (custom_data `plan` is only cross-checked);
   - for a regional price, fetches the billing address (`GET /transactions/{id}?include=address`)
     and grants **only if the billing country is regional**;
   - inserts an `entitlements` row (`source='consumer'`, `external_ref=<txn id>`) starting at
     the later of now and the end of the user's current paid access, lasting the plan's days.
     Re-deliveries are no-ops thanks to the unique `(source, external_ref)` index.
4. Other event types are acknowledged with `200` and ignored.

Response codes from the webhook: `200` handled or deliberately ignored (Paddle stops retrying),
`401` bad signature, `5xx` transient errors (Paddle retries with backoff).

### Regional price paid from a non-regional billing country

The webhook logs `regional price with billing country XX; NOT granted` and returns `200`
with `granted:false`. Resolve manually: refund in Paddle, or grant access with SQL:
```sql
insert into public.entitlements (user_id, plan, starts_at, ends_at, source, external_ref)
values ('<user uuid>', 'pass_90', now(), now() + interval '90 days', 'consumer', '<txn id>');
```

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
   Then complete checkout with a Philippine billing address to see the entitlement granted, or
   a US address to see it refused.

Signature check without Paddle (bash):
```bash
BODY='{"event_type":"ping"}'; TS=$(date +%s)
SIG=$(printf '%s:%s' "$TS" "$BODY" | openssl dgst -sha256 -hmac "$PADDLE_WEBHOOK_SECRET" -hex | sed 's/^.* //')
curl -X POST -H "Paddle-Signature: ts=$TS;h1=$SIG" -d "$BODY" http://localhost:3000/api/billing/webhook
# → {"ok":true,"ignored":"ping"}
```

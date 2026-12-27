# Billing (Paddle Billing, one payment)

PassN400 sells one thing: **full access for $10, paid once, without an end date**. No subscription.
Paddle Billing is the merchant of record (it collects tax/VAT and handles invoices and refunds).
All Paddle calls use plain `fetch` against the v1 API; there is no Paddle SDK dependency.

- **Free account:** practice test 1 (standard format, of the 2025 or the 2008 test), as often as people like, with its results, and one mock interview without AI (`docs/interview-and-help.md`). The interview day guide `/guide` is open to everyone, also without an account. Nothing else. Every other page calls `requireFullAccess()`, which leads to `/pricing`; the APIs answer `402`; and the database refuses the answers (function in migration 0011, trigger in 0006). `isFreeTest` in `src/lib/exam/exam-sets.ts` and 0011 must name the same test. **Run 0011 before deploying:** without it the free test can't be submitted. Running 0006 or 0009 again brings the old limit back, so run 0011 after them.
- **Full access:** everything, with 150 AI requests a day. Stored in `entitlements` as `plan = 'pass_180'` with `ends_at = null`: the enum has no better value, and this needs no migration. The timed passes and the regional prices are gone.
- Open to everyone signed in: `/practice-tests`, `/passed`, `/settings`, `/billing`. After signing in, `/start` leads to `/exam` with full access and to `/practice-tests` without.
- "Free" means *no active entitlement* (see `docs/exam-prep-contract.md`).
- **Refund rule (shown on `/refunds`, `/pricing`, `/terms`):** not satisfied = full refund, no reason needed, no time limit stated. Requests arrive through `/contact` in the `support_messages` table; refund them in the Paddle dashboard, and the webhook ends the access.
- **Groups:** one person pays for 5 to 100 places at the same price and shares one link. See below.
- **Public teaser:** `/try` asks five official questions without an account, shows a score, and leads to `/pricing`. Nothing is stored on the server.

## Code map

| File | Purpose |
| --- | --- |
| `src/lib/billing/pricing.ts` | `FULL_ACCESS` (name, price shown). Pure, client-safe. |
| `src/lib/billing/access.ts` | `getPaidWindow(supabase, userId)`: plan, `isPaid`, `endsAt`. Server-only. |
| `src/lib/billing/gate.ts` | `requireFullAccess()` for pages that need full access, `hasFullAccess()`. **Every new page in the app calls the first one**, unless it is meant to be free. Server-only. |
| `src/lib/billing/paddle.ts` | Paddle API base URL, price id, `paddleFetch`, `verifyPaddleSignature`. Server-only. |
| `src/app/api/billing/checkout/route.ts` | `POST` → `{url}` (Paddle hosted checkout); `409 already_paid` for people who have full access. |
| `src/app/api/billing/webhook/route.ts` | Paddle notification destination; grants and ends access, makes and closes groups. |
| `src/lib/groups.ts` | Join codes, the groups someone paid for, the group behind a link. Server-only. |
| `src/lib/actions/groups.ts` | `joinGroup(code)`: takes a place through the database function `join_group`. |

## Environment variables

| Name | Required | Notes |
| --- | --- | --- |
| `PADDLE_API_KEY` | yes | Server-side API key (Paddle → Developer tools → Authentication). Unset → checkout returns `503 {error:"billing_not_configured"}` and the button says payments are launching soon. Needs write on transactions. |
| `PADDLE_ENV` | no | `production` uses `api.paddle.com`; anything else (default) uses `sandbox-api.paddle.com`. |
| `PADDLE_WEBHOOK_SECRET` | yes | Secret key of the notification destination (Developer tools → Notifications). |
| `PADDLE_PRICE_FULL_ACCESS` | yes | Paddle price id (`pri_…`), one-time, **USD 10**. Must equal `FULL_ACCESS.usd`, which is only what the site shows. |
| `PADDLE_CHECKOUT_URL` | no | Page on an approved domain that loads Paddle.js. If unset, Paddle's **default payment link** is used (must be configured in Checkout settings, otherwise checkout returns `502 checkout_unavailable`). |
| `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN` | yes | Client-side token (`test_…` / `live_…`) used by `/pricing` to open the checkout for `?_ptxn=…`. Safe to expose. |
| `NEXT_PUBLIC_PADDLE_ENV` | yes | `sandbox` or `production`. Keep in step with `PADDLE_ENV`. |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Used by the webhook to write `entitlements`, by exam practice, and by `/try` to load its five questions. Never expose to the browser. |

The old `PADDLE_PRICE_PASS_…` and `TRUST_CF_IPCOUNTRY` variables are no longer read.

## Paddle setup

1. Create a Paddle account (start with **sandbox**). In *Catalog → Products* create one product, "PassN400 full access", with one **one-time** price of USD 10. Copy its `pri_…` id into `PADDLE_PRICE_FULL_ACCESS`. Leave its quantity limits at 1 to 100: groups buy up to 100 of it (`GROUP` in `pricing.ts`).
2. *Checkout → Checkout settings*: set the **default payment link** to `https://<your-host>/pricing` and add the domain to the approved domains.
3. *Developer tools → Notifications*: add a destination `https://<your-host>/api/billing/webhook` subscribed to `transaction.completed`, `adjustment.created` and `adjustment.updated`. Copy its secret key to `PADDLE_WEBHOOK_SECRET`.
4. *Developer tools → Authentication*: create an API key and a client-side token.

## Flow

1. Client `POST /api/billing/checkout` (signed in, else `401`). The server creates a Paddle transaction with `custom_data: { userId }` and returns `{ url }`.
2. After payment Paddle sends `transaction.completed`. The webhook verifies `Paddle-Signature` (HMAC-SHA256 of `"<ts>:<raw body>"`, at most 5 minutes old), checks the **price id**, and inserts an `entitlements` row (`source='consumer'`, `external_ref=<txn id>`, no end date). Re-deliveries are no-ops thanks to the unique `(source, external_ref)` index.
3. On an approved `refund` or `chargeback` adjustment, that entitlement ends now. **Partial refunds also end it** (Paddle reports them as `action: refund`); `chargeback_reverse`, `credit` and pending or rejected adjustments are ignored.
4. Other event types are acknowledged with `200` and ignored.

Response codes from the webhook: `200` handled or deliberately ignored, `401` bad signature, `5xx` transient errors (Paddle retries with backoff).

## Groups

1. `/groups` sends `{ group: { name, places } }` to the checkout route. It creates a transaction with `quantity = places` and `custom_data: { userId, group }`. It refuses with `503` until migration 0012 has run, so nobody pays for a group we can't store.
2. `transaction.completed` with `custom_data.group` makes a row in `organizations` (seats = the quantity **paid for**, `external_ref` = transaction id, a random `join_code`) and an owner in `org_members`. The buyer gets no access from it; they can open their own link.
3. `/join/<code>` → `join_group()` locks the group, checks the places and adds an `entitlements` row with `source = 'agency'` and the group's `org_id`. People who have access already don't use a place.
4. A **full** refund or chargeback sets `closed_at` and ends every entitlement of the group. A **partial** refund of a group changes nothing by itself: lower `seats` by hand in the Table Editor.

A bigger group: insert it by hand in `organizations` (name, slug, seats, join_code: 10 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`) and add its owner to `org_members`.

## Testing locally (sandbox)

1. Put sandbox values in `.env.local` (never commit real keys).
2. Expose the dev server: e.g. `cloudflared tunnel --url http://localhost:3000` or `ngrok http 3000`,
   and point the sandbox notification destination at `<tunnel>/api/billing/webhook`.
3. Sign in, then:
   ```js
   await fetch("/api/billing/checkout", { method: "POST" }).then(r => r.json())
   ```
   Open the returned URL and pay with Paddle's test card `4242 4242 4242 4242`, any future
   expiry, CVC `100`.
4. Check `select * from entitlements order by created_at desc limit 5;` — a row with
   `external_ref = 'txn_…'` should appear. Use *Notifications → Replay* in Paddle to confirm
   the second delivery does not create a duplicate.
5. Refund the transaction in the sandbox dashboard; once the adjustment is approved, the
   entitlement's `ends_at` should be set to the time the webhook ran.

Signature check without Paddle (bash):
```bash
BODY='{"event_type":"ping"}'; TS=$(date +%s)
SIG=$(printf '%s:%s' "$TS" "$BODY" | openssl dgst -sha256 -hmac "$PADDLE_WEBHOOK_SECRET" -hex | sed 's/^.* //')
curl -X POST -H "Paddle-Signature: ts=$TS;h1=$SIG" -d "$BODY" http://localhost:3000/api/billing/webhook
# → {"ok":true,"ignored":"ping"}
```

## Free days (through January 15, 2027)

Migration 0013 gives every account, also new ones, an entitlement with `source = 'promo'` that ends by itself. Migration 0014 moved the end from 2026-12-31 to 2027-01-16 08:00 UTC. The paywall is unchanged and is back by itself then. `src/lib/billing/free-days.ts` has the same date for the banner, `/pricing`, `/billing` and the score of `/try`.

- **Stop now:** `update public.entitlements set ends_at = now() where source = 'promo' and ends_at > now();` and `drop trigger if exists on_auth_user_free_days on auth.users;`, and set the date in `free-days.ts` to the past.
- **Longer:** new date in `free_days_end()`, update `ends_at` of the promo rows, and the same date in `free-days.ts`.

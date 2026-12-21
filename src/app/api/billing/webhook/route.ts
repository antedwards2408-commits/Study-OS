import { NextResponse } from "next/server";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { getPaidWindow } from "@/lib/billing/access";
import { getPlan, isRegionalCountry, normalizeCountry } from "@/lib/billing/pricing";
import { paddleFetch, planForPriceId, verifyPaddleSignature } from "@/lib/billing/paddle";

// POST /api/billing/webhook — Paddle Billing notification destination.
// Verifies Paddle-Signature, then on transaction.completed grants an entitlement:
//   - plan comes from the configured price id (not from client-supplied custom_data)
//   - idempotent on (source='consumer', external_ref=<transaction id>)
//   - starts at the later of now or the end of the user's current paid access
//   - regional prices are only honoured when the billing country is a regional country
// Status codes: 2xx = handled/ignored (Paddle stops retrying), 401 = bad signature,
// 5xx = transient failure (Paddle retries).

const DAY_MS = 24 * 60 * 60 * 1000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type PaddleTransactionData = {
  id: string;
  status?: string;
  custom_data?: { userId?: unknown; plan?: unknown } | null;
  items?: { price?: { id?: string } | null; price_id?: string; quantity?: number }[];
};

type PaddleEvent = {
  event_id?: string;
  event_type?: string;
  data?: PaddleTransactionData;
};

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status });
}

async function billingCountry(transactionId: string): Promise<string | null> {
  const res = await paddleFetch<{ data: { address?: { country_code?: string } | null } }>(
    `/transactions/${encodeURIComponent(transactionId)}?include=address`,
  );
  return normalizeCountry(res.data.address?.country_code);
}

export async function POST(request: Request) {
  const secret = process.env.PADDLE_WEBHOOK_SECRET;
  if (!secret || !process.env.PADDLE_API_KEY || !isAdminConfigured()) {
    return json({ error: "billing_not_configured" }, 503);
  }

  // Signature is over the exact bytes received: read raw text before parsing.
  const rawBody = await request.text();
  if (!verifyPaddleSignature(rawBody, request.headers.get("paddle-signature"), secret)) {
    return json({ error: "invalid_signature" }, 401);
  }

  let event: PaddleEvent;
  try {
    event = JSON.parse(rawBody) as PaddleEvent;
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  if (event.event_type !== "transaction.completed") {
    return json({ ok: true, ignored: event.event_type ?? "unknown" });
  }

  const txn = event.data;
  if (!txn?.id) return json({ ok: true, ignored: "missing_transaction" });
  const log = (msg: string) => console.warn(`[billing/webhook] ${txn.id}: ${msg}`);

  const userId = txn.custom_data?.userId;
  if (typeof userId !== "string" || !UUID_RE.test(userId)) {
    log("no userId in custom_data; not from our checkout");
    return json({ ok: true, granted: false, reason: "missing_user" });
  }

  // Exactly one of our configured prices must be in the transaction.
  const matches = (txn.items ?? [])
    .map((item) => item.price?.id ?? item.price_id)
    .filter((id): id is string => typeof id === "string")
    .map(planForPriceId)
    .filter((m) => m !== null);
  if (matches.length !== 1) {
    log(`expected one configured price, found ${matches.length}`);
    return json({ ok: true, granted: false, reason: "unknown_price" });
  }
  const { plan, tier } = matches[0];
  if (txn.custom_data?.plan !== plan) {
    log(`custom_data.plan=${String(txn.custom_data?.plan)} differs from price plan=${plan}; using price`);
  }

  if (tier === "regional") {
    let country: string | null;
    try {
      country = await billingCountry(txn.id);
    } catch (err) {
      console.error("[billing/webhook] address lookup failed", err instanceof Error ? err.message : err);
      return json({ error: "address_lookup_failed" }, 502);
    }
    if (!isRegionalCountry(country)) {
      // Paid the regional price from a non-regional billing country: do not grant.
      // Resolve by refunding in Paddle or granting manually (see docs/billing.md).
      log(`regional price with billing country ${country ?? "unknown"}; NOT granted`);
      return json({ ok: true, granted: false, reason: "regional_country_mismatch" });
    }
  }

  const admin = createAdminClient();
  const externalRef = txn.id;

  // Cheap idempotency check first; the unique index is the real guard against races.
  const existing = await admin
    .from("entitlements")
    .select("id")
    .eq("source", "consumer")
    .eq("external_ref", externalRef)
    .maybeSingle();
  if (existing.error) {
    console.error("[billing/webhook] lookup failed", existing.error.message);
    return json({ error: "db_error" }, 500);
  }
  if (existing.data) return json({ ok: true, granted: true, duplicate: true });

  const now = new Date();
  let startMs = now.getTime();
  try {
    const window = await getPaidWindow(admin, userId, now);
    if (window.isPaid && window.endsAt) startMs = Math.max(startMs, Date.parse(window.endsAt));
  } catch (err) {
    console.error("[billing/webhook]", err instanceof Error ? err.message : err);
    return json({ error: "db_error" }, 500);
  }
  const days = getPlan(plan).days!;
  const startsAt = new Date(startMs).toISOString();
  const endsAt = new Date(startMs + days * DAY_MS).toISOString();

  const { error } = await admin.from("entitlements").insert({
    user_id: userId,
    plan,
    starts_at: startsAt,
    ends_at: endsAt,
    source: "consumer",
    external_ref: externalRef,
  });
  if (error) {
    if (error.code === "23505") return json({ ok: true, granted: true, duplicate: true });
    if (error.code === "23503") {
      log(`user ${userId} does not exist; NOT granted`);
      return json({ ok: true, granted: false, reason: "unknown_user" });
    }
    console.error("[billing/webhook] insert failed", error.message);
    return json({ error: "db_error" }, 500);
  }

  return json({ ok: true, granted: true, plan, startsAt, endsAt });
}

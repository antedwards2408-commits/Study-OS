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
//   - a regional price paid from a non-regional billing country is still granted, but
//     logged as a structured warning (tag billing.regional_country_mismatch) for review
// On adjustment.created / adjustment.updated (refund or chargeback, status approved) it ends
// the entitlement for that transaction now. Idempotent.
//
// Known rare race: two different purchases by the same user processed concurrently both read
// the same current end date, so the passes overlap instead of queueing (the user loses up to
// one pass length). Accepted for now; see docs/billing.md.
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

type PaddleAdjustmentData = {
  id: string;
  action?: string;
  status?: string;
  transaction_id?: string;
};

type PaddleEvent = {
  event_id?: string;
  event_type?: string;
  data?: unknown;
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

/**
 * Approved refund or chargeback → end the transaction's entitlement now.
 * Active pass: ends_at = now. Queued pass (starts in the future): moved to an already-ended
 * window [now - 1s, now] so it never activates (ends_at > starts_at CHECK stays satisfied).
 * Rows that already ended are untouched, so redelivery is a no-op.
 */
async function handleAdjustment(adj: PaddleAdjustmentData | undefined) {
  if (!adj?.transaction_id) return json({ ok: true, ignored: "missing_transaction" });
  if (adj.action !== "refund" && adj.action !== "chargeback") {
    return json({ ok: true, ignored: `adjustment_${adj.action ?? "unknown"}` });
  }
  if (adj.status !== "approved") return json({ ok: true, ignored: `adjustment_${adj.status ?? "unknown"}` });

  const admin = createAdminClient();
  const now = new Date();
  const nowIso = now.toISOString();
  const ref = adj.transaction_id;

  const active = await admin
    .from("entitlements")
    .update({ ends_at: nowIso })
    .eq("source", "consumer")
    .eq("external_ref", ref)
    .lte("starts_at", nowIso)
    .or(`ends_at.is.null,ends_at.gt.${nowIso}`)
    .select("id");
  const queued = await admin
    .from("entitlements")
    .update({ starts_at: new Date(now.getTime() - 1000).toISOString(), ends_at: nowIso })
    .eq("source", "consumer")
    .eq("external_ref", ref)
    .gt("starts_at", nowIso)
    .select("id");
  const error = active.error ?? queued.error;
  if (error) {
    console.error("[billing/webhook] revoke failed", error.message);
    return json({ error: "db_error" }, 500);
  }
  const revoked = (active.data?.length ?? 0) + (queued.data?.length ?? 0);
  console.warn(
    JSON.stringify({
      tag: "billing.entitlement_revoked",
      adjustmentId: adj.id,
      action: adj.action,
      transactionId: adj.transaction_id,
      revoked,
    }),
  );
  return json({ ok: true, revoked });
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

  if (event.event_type === "adjustment.created" || event.event_type === "adjustment.updated") {
    return handleAdjustment(event.data as PaddleAdjustmentData | undefined);
  }
  if (event.event_type !== "transaction.completed") {
    return json({ ok: true, ignored: event.event_type ?? "unknown" });
  }

  const txn = event.data as PaddleTransactionData | undefined;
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
      // The country is only used for the mismatch log below, so a failed
      // lookup must never block access the customer has paid for.
      console.error("[billing/webhook] address lookup failed", err instanceof Error ? err.message : err);
      country = null;
    }
    if (!isRegionalCountry(country)) {
      // Never take money without granting access: grant anyway, flag for review.
      console.warn(
        JSON.stringify({
          tag: "billing.regional_country_mismatch",
          transactionId: txn.id,
          userId,
          plan,
          billingCountry: country,
        }),
      );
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

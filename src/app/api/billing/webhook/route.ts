import { NextResponse } from "next/server";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { FULL_ACCESS, GROUP } from "@/lib/billing/pricing";
import { fullAccessPriceId, verifyPaddleSignature } from "@/lib/billing/paddle";
import { newJoinCode } from "@/lib/groups";

// POST /api/billing/webhook — Paddle Billing notification destination.
// Verifies Paddle-Signature, then on transaction.completed grants full access without an end date:
//   - only for the configured price id
//   - idempotent on (source='consumer', external_ref=<transaction id>)
// A payment for a group (custom_data.group) makes the group and its join link instead, with as many
// places as were paid for. Idempotent on organizations.external_ref.
// On adjustment.created / adjustment.updated (refund or chargeback, status approved) it ends
// the entitlement for that transaction now, or closes the group and ends everyone's access. Idempotent.
//
// Status codes: 2xx = handled/ignored (Paddle stops retrying), 401 = bad signature,
// 5xx = transient failure (Paddle retries).

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type PaddleTransactionData = {
  id: string;
  status?: string;
  custom_data?: { userId?: unknown; group?: unknown } | null;
  items?: { price?: { id?: string } | null; price_id?: string; quantity?: number }[];
};

type PaddleAdjustmentData = {
  id: string;
  /** "partial" can still give everything back: then each of its items is "full". */
  type?: string;
  items?: { type?: string }[];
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

type Admin = ReturnType<typeof createAdminClient>;
type Result = ReturnType<typeof json>;

/** Makes the group that was paid for, with the buyer as its owner. */
async function grantGroup(admin: Admin, txnId: string, userId: string, name: string, seats: number): Promise<Result> {
  const find = () => admin.from("organizations").select("id").eq("external_ref", txnId).maybeSingle();
  let { data: org, error } = await find();
  if (!org && !error) {
    const created = await admin
      .from("organizations")
      .insert({
        name: name.trim().slice(0, GROUP.maxName) || "Group",
        slug: `group-${txnId.toLowerCase()}`,
        seats,
        join_code: newJoinCode(),
        external_ref: txnId,
      })
      .select("id")
      .single();
    // Someone else's delivery of the same payment was faster.
    ({ data: org, error } = created.error?.code === "23505" ? await find() : created);
  }
  if (!org) {
    console.error("[billing/webhook] group failed", error?.message ?? "not found");
    return json({ error: "db_error" }, 500);
  }
  const owner = await admin.from("org_members").upsert({ org_id: org.id, user_id: userId, role: "owner" });
  if (owner.error && owner.error.code !== "23503") {
    console.error("[billing/webhook] group owner failed", owner.error.message);
    return json({ error: "db_error" }, 500);
  }
  if (owner.error) console.warn(`[billing/webhook] ${txnId}: user ${userId} does not exist; the group has no owner`);
  return json({ ok: true, granted: true, group: org.id, seats });
}

/** A refunded group: the link stops working and everyone who joined loses access. Null when it wasn't a group. */
async function closeGroup(admin: Admin, adj: PaddleAdjustmentData, nowIso: string): Promise<Result | null> {
  const { data: org, error } = await admin
    .from("organizations")
    .select("id")
    .eq("external_ref", adj.transaction_id ?? "")
    .maybeSingle();
  // 42703: before migration 0012 there are no groups.
  if (error?.code === "42703") return null;
  if (error) {
    console.error("[billing/webhook] group lookup failed", error.message);
    return json({ error: "db_error" }, 500);
  }
  if (!org) return null;
  // Money back for a few places must not lock out the whole class.
  const everything = adj.type !== "partial" || (!!adj.items?.length && adj.items.every((item) => item.type === "full"));
  if (adj.action === "refund" && !everything) {
    console.warn(`[billing/webhook] ${adj.transaction_id}: partial refund of group ${org.id}; lower its seats by hand`);
    return json({ ok: true, ignored: "partial_group_refund" });
  }
  // Closed first, so nobody can join between the two steps.
  const closed = await admin.from("organizations").update({ closed_at: nowIso }).eq("id", org.id).is("closed_at", null);
  const ended = closed.error
    ? closed
    : await admin.from("entitlements").update({ ends_at: nowIso }).eq("org_id", org.id).is("ends_at", null);
  if (ended.error) {
    console.error("[billing/webhook] closing the group failed", ended.error.message);
    return json({ error: "db_error" }, 500);
  }
  console.warn(JSON.stringify({ tag: "billing.group_closed", adjustmentId: adj.id, group: org.id }));
  return json({ ok: true, closed: org.id });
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

  const group = await closeGroup(admin, adj, nowIso);
  if (group) return group;

  const { data: rows, error } = await admin
    .from("entitlements")
    .select("id, starts_at, ends_at")
    .eq("source", "consumer")
    .eq("external_ref", ref);
  if (error) {
    console.error("[billing/webhook] revoke lookup failed", error.message);
    return json({ error: "db_error" }, 500);
  }
  let revoked = 0;
  for (const row of rows) {
    if (row.ends_at !== null && Date.parse(row.ends_at) <= now.getTime()) continue;
    const queued = Date.parse(row.starts_at) >= now.getTime();
    const { error: writeError } = await admin
      .from("entitlements")
      .update({ ends_at: nowIso, ...(queued ? { starts_at: new Date(now.getTime() - 1000).toISOString() } : {}) })
      .eq("id", row.id);
    if (writeError) {
      console.error("[billing/webhook] revoke failed", writeError.message);
      return json({ error: "db_error" }, 500);
    }
    revoked += 1;
  }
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

  // The price decides, not anything the browser sent.
  const priceId = fullAccessPriceId();
  if (!priceId) return json({ error: "billing_not_configured" }, 503);
  const bought = (txn.items ?? []).filter((item) => (item.price?.id ?? item.price_id) === priceId);
  if (bought.length === 0) {
    log("no full access price in this transaction");
    return json({ ok: true, granted: false, reason: "unknown_price" });
  }

  const admin = createAdminClient();
  const externalRef = txn.id;

  const group = txn.custom_data?.group;
  if (typeof group === "string") {
    // What was paid for, in case the number was changed at the checkout.
    const seats = bought.reduce((sum, item) => sum + (item.quantity ?? 1), 0);
    return grantGroup(admin, externalRef, userId, group, seats);
  }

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

  const startsAt = new Date().toISOString();
  const { error } = await admin.from("entitlements").insert({
    user_id: userId,
    plan: FULL_ACCESS.plan,
    starts_at: startsAt,
    ends_at: null, // no end date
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

  return json({ ok: true, granted: true, startsAt });
}

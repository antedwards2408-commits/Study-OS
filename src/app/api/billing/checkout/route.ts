import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getPaidWindow } from "@/lib/billing/access";
import { GROUP } from "@/lib/billing/pricing";
import { PRICE_ENV, PaddleError, fullAccessPriceId, paddleFetch } from "@/lib/billing/paddle";

// POST /api/billing/checkout
//   no body                          → full access for the person who is signed in
//   { group: { name, places } }      → that many places for a group; people join with a link
// → 200 { url } (Paddle hosted checkout for a new transaction)
// → 409 already_paid when the learner has full access already (never for a group)
// → 422 invalid_group when the name or the number of places is not allowed

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

type PaddleTransaction = { data: { id: string; checkout?: { url?: string | null } | null } };

const bodySchema = z.object({
  group: z
    .object({
      name: z.string().trim().min(1).max(GROUP.maxName),
      places: z.number().int().min(GROUP.minPlaces).max(GROUP.maxPlaces),
    })
    .optional(),
});

export async function POST(request: Request) {
  if (!process.env.PADDLE_API_KEY) return fail("billing_not_configured", 503);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("unauthorized", 401);

  const priceId = fullAccessPriceId();
  if (!priceId) {
    console.error(`[billing/checkout] ${PRICE_ENV} is not set`);
    return fail("billing_not_configured", 503);
  }

  const raw = await request.text();
  let json: unknown = {};
  try {
    if (raw) json = JSON.parse(raw);
  } catch {
    return fail("invalid_json", 400);
  }
  const body = bodySchema.safeParse(json);
  if (!body.success) return fail("invalid_group", 422);
  const { group } = body.data;

  try {
    if (group) {
      // Never take money for a group we couldn't store: migration 0012 has to be there.
      if (!isAdminConfigured()) return fail("billing_not_configured", 503);
      const { error } = await createAdminClient().from("organizations").select("join_code").limit(1);
      if (error) {
        console.error("[billing/checkout] groups are not ready", error.message);
        return fail("billing_not_configured", 503);
      }
    } else {
      // Paying twice for something without an end date helps nobody.
      const window = await getPaidWindow(supabase, user.id);
      if (window.isPaid && window.endsAt === null) return fail("already_paid", 409);
    }
  } catch (err) {
    console.error("[billing/checkout]", err instanceof Error ? err.message : err);
    return fail("checkout_failed", 502);
  }

  const checkoutUrl = process.env.PADDLE_CHECKOUT_URL?.trim();
  try {
    const txn = await paddleFetch<PaddleTransaction>("/transactions", {
      method: "POST",
      body: {
        items: [{ price_id: priceId, quantity: group?.places ?? 1 }],
        custom_data: { userId: user.id, ...(group ? { group: group.name } : {}) },
        ...(checkoutUrl ? { checkout: { url: checkoutUrl } } : {}),
      },
    });
    const url = txn.data.checkout?.url;
    if (!url) {
      // Paddle only returns a URL when a default payment link (or checkout.url) is set.
      console.error(`[billing/checkout] transaction ${txn.data.id} has no checkout url`);
      return fail("checkout_unavailable", 502);
    }
    return NextResponse.json({ url });
  } catch (err) {
    console.error("[billing/checkout]", err instanceof Error ? err.message : err);
    if (err instanceof PaddleError && err.status === 503) return fail("billing_not_configured", 503);
    return fail("checkout_failed", 502);
  }
}

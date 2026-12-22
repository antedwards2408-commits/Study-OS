import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { countryFromHeaders, isPaidPlanId, priceFor } from "@/lib/billing/pricing";
import { PaddleError, paddleFetch, priceEnvName, priceIdFor } from "@/lib/billing/paddle";

// POST /api/billing/checkout  body: { plan: "pass_30" | "pass_90" | "pass_180" }
// → 200 { url } (Paddle hosted checkout for a new transaction)
// Price tier (standard/regional) comes from the visitor's IP country; the webhook
// re-checks it against the billing country before granting access.

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

type PaddleTransaction = { data: { id: string; checkout?: { url?: string | null } | null } };

export async function POST(request: Request) {
  if (!process.env.PADDLE_API_KEY) return fail("billing_not_configured", 503);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("unauthorized", 401);

  let body: { plan?: unknown };
  try {
    body = (await request.json()) as { plan?: unknown };
  } catch {
    return fail("invalid_json", 400);
  }
  const plan = body?.plan;
  if (!isPaidPlanId(plan)) return fail("invalid_plan", 400);

  const { regional } = priceFor(plan, countryFromHeaders(request.headers));
  const tier = regional ? "regional" : "standard";
  const priceId = priceIdFor(plan, tier);
  if (!priceId) {
    console.error(`[billing/checkout] ${priceEnvName(plan, tier)} is not set`);
    return fail("billing_not_configured", 503);
  }

  const checkoutUrl = process.env.PADDLE_CHECKOUT_URL?.trim();
  try {
    const txn = await paddleFetch<PaddleTransaction>("/transactions", {
      method: "POST",
      body: {
        items: [{ price_id: priceId, quantity: 1 }],
        custom_data: { userId: user.id, plan },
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

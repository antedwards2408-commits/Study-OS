import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPaidWindow } from "@/lib/billing/access";
import { PRICE_ENV, PaddleError, fullAccessPriceId, paddleFetch } from "@/lib/billing/paddle";

// POST /api/billing/checkout (no body: there is one thing to buy)
// → 200 { url } (Paddle hosted checkout for a new transaction)
// → 409 already_paid when the learner has full access already

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

type PaddleTransaction = { data: { id: string; checkout?: { url?: string | null } | null } };

export async function POST() {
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

  // Paying twice for something without an end date helps nobody.
  try {
    const window = await getPaidWindow(supabase, user.id);
    if (window.isPaid && window.endsAt === null) return fail("already_paid", 409);
  } catch (err) {
    console.error("[billing/checkout]", err instanceof Error ? err.message : err);
    return fail("checkout_failed", 502);
  }

  const checkoutUrl = process.env.PADDLE_CHECKOUT_URL?.trim();
  try {
    const txn = await paddleFetch<PaddleTransaction>("/transactions", {
      method: "POST",
      body: {
        items: [{ price_id: priceId, quantity: 1 }],
        custom_data: { userId: user.id },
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

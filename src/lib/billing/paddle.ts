import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { PAID_PLAN_IDS, type PaidPlanId } from "./pricing";

// Minimal Paddle Billing (v1 API) helpers over plain fetch.
// Docs: https://developer.paddle.com/api-reference/overview

export type PriceTier = "standard" | "regional";

export function paddleApiBase(): string {
  return process.env.PADDLE_ENV === "production"
    ? "https://api.paddle.com"
    : "https://sandbox-api.paddle.com";
}

/** Env var holding the Paddle price id, e.g. PADDLE_PRICE_PASS_90_REGIONAL. */
export function priceEnvName(plan: PaidPlanId, tier: PriceTier): string {
  return `PADDLE_PRICE_${plan.toUpperCase()}_${tier.toUpperCase()}`;
}

export function priceIdFor(plan: PaidPlanId, tier: PriceTier): string | null {
  return process.env[priceEnvName(plan, tier)]?.trim() || null;
}

/** Reverse lookup: which plan/tier a Paddle price id was configured for. */
export function planForPriceId(priceId: string): { plan: PaidPlanId; tier: PriceTier } | null {
  for (const plan of PAID_PLAN_IDS) {
    for (const tier of ["standard", "regional"] as const) {
      if (priceIdFor(plan, tier) === priceId) return { plan, tier };
    }
  }
  return null;
}

export class PaddleError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** Authenticated JSON request to the Paddle API. Throws PaddleError on non-2xx. */
export async function paddleFetch<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const apiKey = process.env.PADDLE_API_KEY;
  if (!apiKey) throw new PaddleError("PADDLE_API_KEY is not set", 503);
  const res = await fetch(`${paddleApiBase()}${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  const text = await res.text();
  if (!res.ok) {
    // Paddle errors look like { error: { code, detail } }; don't echo the request back.
    let detail = text.slice(0, 300);
    try {
      const parsed = JSON.parse(text) as { error?: { code?: string; detail?: string } };
      if (parsed.error) detail = `${parsed.error.code ?? ""} ${parsed.error.detail ?? ""}`.trim();
    } catch {
      // keep raw snippet
    }
    throw new PaddleError(`Paddle ${init.method ?? "GET"} ${path} failed (${res.status}): ${detail}`, res.status);
  }
  return JSON.parse(text) as T;
}

/** Max age of a webhook signature timestamp, in seconds. */
export const WEBHOOK_TOLERANCE_SECONDS = 300;

/**
 * Verifies a `Paddle-Signature: ts=<unix>;h1=<hex>[;h1=<hex>]` header against the raw body.
 * Signed payload is `${ts}:${rawBody}`, HMAC-SHA256 with the endpoint's secret key.
 * Multiple h1 values can appear while a secret is being rotated; any match passes.
 */
export function verifyPaddleSignature(
  rawBody: string,
  header: string | null,
  secret: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): boolean {
  if (!header) return false;
  let ts: string | null = null;
  const signatures: string[] = [];
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key === "ts") ts = value;
    else if (key === "h1") signatures.push(value);
  }
  if (!ts || !/^\d+$/.test(ts) || signatures.length === 0) return false;
  if (Math.abs(nowSeconds - Number(ts)) > WEBHOOK_TOLERANCE_SECONDS) return false;

  const expected = createHmac("sha256", secret).update(`${ts}:${rawBody}`).digest();
  return signatures.some((sig) => {
    if (!/^[0-9a-f]+$/i.test(sig)) return false;
    const given = Buffer.from(sig, "hex");
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

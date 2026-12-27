import { z } from "zod";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { VISIT_SOURCES, VISIT_STEPS } from "@/lib/visits";

const body = z.object({
  steps: z.array(z.enum(VISIT_STEPS)).min(1).max(VISIT_STEPS.length),
  source: z.enum(VISIT_SOURCES),
});

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit/i;

/** Adds one to today's totals. Nothing about the visitor is saved or logged. Always answers 204. */
export async function POST(request: Request) {
  const done = new Response(null, { status: 204 });
  // Only from our own pages.
  if (request.headers.get("sec-fetch-site") === "cross-site" || BOT.test(request.headers.get("user-agent") ?? "bot")) {
    return done;
  }
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !isAdminConfigured()) return done;

  const admin = createAdminClient();
  const results = await Promise.all(
    [...new Set(parsed.data.steps)].map((step) => admin.rpc("count_visit", { p_step: step, p_source: parsed.data.source })),
  );
  const failed = results.find((r) => r.error);
  // Before migration 0014 has run, this only shows in the log.
  if (failed) console.error("[visit]", failed.error?.message);
  return done;
}

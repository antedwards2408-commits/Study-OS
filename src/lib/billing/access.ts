import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { FREE_MONTHLY_QUESTION_LIMIT, type PlanId } from "./pricing";

type Client = SupabaseClient<Database>;

export type Access = {
  plan: PlanId;
  isPaid: boolean;
  /** When paid access runs out (end of back-to-back passes); null when free or open-ended. */
  endsAt: string | null;
  questionsUsedThisMonth: number;
  freeLimit: number;
  canAnswer: boolean;
};

export type PaidWindow = {
  /** Plan of the entitlement active right now; "free" when none. */
  plan: PlanId;
  isPaid: boolean;
  /**
   * End of contiguous paid access, following passes that start exactly when (or before)
   * the previous one ends. null when not paid, or when an open-ended entitlement is in the chain.
   */
  endsAt: string | null;
};

/**
 * The user's current paid window. Works with the user's own (RLS) client or the
 * service-role client. Throws on database errors.
 */
export async function getPaidWindow(
  supabase: Client,
  userId: string,
  now: Date = new Date(),
): Promise<PaidWindow> {
  const iso = now.toISOString();
  const { data, error } = await supabase
    .from("entitlements")
    .select("plan, starts_at, ends_at")
    .eq("user_id", userId)
    .or(`ends_at.is.null,ends_at.gt.${iso}`)
    .order("starts_at", { ascending: true });
  if (error) throw new Error(`getPaidWindow: ${error.message}`);

  const rows = (data ?? []).map((r) => ({
    plan: r.plan as PlanId,
    start: Date.parse(r.starts_at),
    end: r.ends_at === null ? Infinity : Date.parse(r.ends_at),
  }));
  const t = now.getTime();
  const active = rows.filter((r) => r.start <= t && r.end > t);
  if (active.length === 0) return { plan: "free", isPaid: false, endsAt: null };

  // Plan = the active entitlement lasting longest (same rule as getActiveEntitlement).
  const current = active.reduce((a, b) => (b.end > a.end ? b : a));
  let end = current.end;
  // Rows are sorted by start, so one pass extends the chain through queued passes.
  for (const r of rows) {
    if (end === Infinity) break;
    if (r.start <= end && r.end > end) end = r.end;
  }
  return {
    plan: current.plan,
    isPaid: current.plan !== "free",
    endsAt: end === Infinity ? null : new Date(end).toISOString(),
  };
}

/** First instant of the current calendar month, UTC. */
function startOfMonthUtc(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

/** Number of questions the user answered this calendar month (UTC). */
export async function countQuestionsThisMonth(
  supabase: Client,
  userId: string,
  now: Date = new Date(),
): Promise<number> {
  const { count, error } = await supabase
    .from("attempts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", startOfMonthUtc(now).toISOString());
  if (error) throw new Error(`countQuestionsThisMonth: ${error.message}`);
  return count ?? 0;
}

/**
 * What the user may do right now. Pass the cookie-authenticated server client
 * (RLS lets users read their own entitlements and attempts).
 * Free = no active entitlement; free users may answer FREE_MONTHLY_QUESTION_LIMIT per month.
 */
export async function getAccess(supabase: Client, userId: string): Promise<Access> {
  const now = new Date();
  const [window, used] = await Promise.all([
    getPaidWindow(supabase, userId, now),
    countQuestionsThisMonth(supabase, userId, now),
  ]);
  return {
    plan: window.plan,
    isPaid: window.isPaid,
    endsAt: window.endsAt,
    questionsUsedThisMonth: used,
    freeLimit: FREE_MONTHLY_QUESTION_LIMIT,
    canAnswer: window.isPaid || used < FREE_MONTHLY_QUESTION_LIMIT,
  };
}

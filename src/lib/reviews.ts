import "server-only";

import { unstable_cache } from "next/cache";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";

export const REVIEWS_TAG = "reviews";

export type PublicReview = { id: number; firstName: string; state: string | null; message: string };

/**
 * Reviews to show: real ones only, which the writer allowed and we approved in Supabase
 * (Table Editor > reviews > approved). None before migration 0012 has run.
 */
export const getPublicReviews = unstable_cache(
  async (): Promise<PublicReview[]> => {
    if (!isAdminConfigured()) return [];
    const { data, error } = await createAdminClient()
      .from("reviews")
      .select("first_name, home_state, message")
      .eq("approved", true)
      .eq("may_publish", true)
      .neq("message", "")
      .order("created_at", { ascending: false })
      .limit(6);
    if (error) {
      console.error("[reviews] read failed", error.message);
      return [];
    }
    return data.map((r, id) => ({ id, firstName: r.first_name, state: r.home_state, message: r.message }));
  },
  ["public-reviews"],
  { revalidate: 600, tags: [REVIEWS_TAG] },
);

"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { homeState } from "@/lib/gov/states";
import { REVIEWS_TAG } from "@/lib/reviews";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  firstName: z.string().trim().min(1).max(40),
  state: z.string().refine((code) => code === "" || homeState(code) !== null),
  message: z.string().trim().max(500),
  mayPublish: z.boolean(),
});

export type ReviewState = {
  status: "idle" | "saved" | "error";
  message?: string;
  field?: "firstName" | "message";
  values?: z.infer<typeof schema>;
};

export async function saveReview(_previous: ReviewState, form: FormData): Promise<ReviewState> {
  const values = {
    firstName: String(form.get("firstName") ?? "").slice(0, 100),
    state: String(form.get("state") ?? "").slice(0, 5),
    message: String(form.get("message") ?? "").slice(0, 1000),
    mayPublish: form.get("mayPublish") === "on",
  };
  const fail = (message: string, field?: ReviewState["field"]): ReviewState => ({ status: "error", message, field, values });

  const { data } = await (await createClient()).auth.getUser();
  if (!data.user) return fail("You need to be signed in.");
  const parsed = schema.safeParse(values);
  if (!parsed.success) {
    if (parsed.error.issues[0]?.path[0] === "message") return fail("That is too long. Keep it under 500 characters.", "message");
    return fail("Enter your first name, up to 40 letters.", "firstName");
  }

  const failed = "We couldn't save this. Please try again in a few minutes.";
  if (!isAdminConfigured()) return fail(failed);
  // A changed review has to be approved again.
  const { error } = await createAdminClient().from("reviews").upsert({
    user_id: data.user.id,
    first_name: parsed.data.firstName,
    home_state: parsed.data.state || null,
    message: parsed.data.message,
    may_publish: parsed.data.mayPublish,
    approved: false,
  });
  if (error) {
    console.error("[reviews] save failed", error.message);
    return fail(failed);
  }
  updateTag(REVIEWS_TAG);
  revalidatePath("/passed");
  return { status: "saved" };
}

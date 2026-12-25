"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { REVIEWS_TAG } from "@/lib/reviews";
import type { Database } from "@/types/database";

/** Uploads from the old study tools: `<user id>/<material id>/<file>`. */
const BUCKET = "materials";
const PAGE = 100;

async function deleteUploads(admin: SupabaseClient<Database>, folder: string): Promise<void> {
  const files = admin.storage.from(BUCKET);
  const paths: string[] = [];
  const folders = [folder];
  for (let next = folders.pop(); next !== undefined; next = folders.pop()) {
    for (let offset = 0; ; offset += PAGE) {
      const { data, error } = await files.list(next, { limit: PAGE, offset });
      if (error) throw new Error(`list uploads: ${error.message}`);
      // Folders have no id.
      for (const item of data) (item.id ? paths : folders).push(`${next}/${item.name}`);
      if (data.length < PAGE) break;
    }
  }
  for (let i = 0; i < paths.length; i += PAGE) {
    const { error } = await files.remove(paths.slice(i, i + PAGE));
    if (error) throw new Error(`remove uploads: ${error.message}`);
  }
}

/**
 * Deletes the signed-in person for good. Every table that holds their data refers to the user
 * with "on delete cascade", so removing the user removes it all. Messages to support stay, without
 * the link to the account, until they are dealt with.
 */
export async function deleteAccount(): Promise<{ error: string }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/sign-in");

  const failed = { error: "We couldn't delete your account. Please try again, or write to us on the contact page." };
  if (!isAdminConfigured()) {
    console.error("[account] SUPABASE_SERVICE_ROLE_KEY is not set; accounts can't be deleted");
    return failed;
  }
  try {
    const admin = createAdminClient();
    await deleteUploads(admin, data.user.id);
    if (data.user.email) {
      const { error } = await admin.from("waitlist").delete().eq("email", data.user.email.toLowerCase());
      if (error) throw new Error(`waitlist: ${error.message}`);
    }
    const { error } = await admin.auth.admin.deleteUser(data.user.id);
    if (error) throw new Error(`user: ${error.message}`);
  } catch (err) {
    console.error("[account] delete failed", err instanceof Error ? err.message : err);
    return failed;
  }
  updateTag(REVIEWS_TAG);
  // The account is gone, so this only clears the cookies. It must not stop the way out.
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  redirect("/account-deleted");
}

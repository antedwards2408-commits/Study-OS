import "server-only";

import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser, type SessionUser } from "@/lib/supabase/session-user";
import type { Database } from "@/types/database";
import { getPaidWindow } from "./access";

// Without full access people can take practice test 1 and one mock interview without AI, and
// anybody can read the interview day guide: every other page asks here first. The APIs behind those pages answer 402, and the database refuses the answers.

/** Whether the signed-in person has paid. Read once per request. */
export const hasFullAccess = cache(async (): Promise<boolean> => {
  const user = await getSessionUser();
  return user !== null && (await getPaidWindow(await createClient(), user.id)).isPaid;
});

/** The signed-in person, or a redirect: to sign in, or to the $10 page. */
export async function requireFullAccess(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  if (!(await hasFullAccess())) redirect("/pricing");
  return user;
}

/**
 * `requireFullAccess` for a page that also reads the learner's own data: `read` starts at once
 * instead of after the check, so the page waits for the slowest question to the database and not
 * for all of them in turn. What it read is thrown away if the visitor has no access.
 */
export async function readWithFullAccess<Data>(
  read: (user: SessionUser, supabase: SupabaseClient<Database>) => Promise<Data>,
): Promise<{ user: SessionUser; supabase: SupabaseClient<Database>; data: Data }> {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  const supabase = await createClient();
  const reading = read(user, supabase);
  // The access check decides first, also when reading fails before it is done.
  reading.catch(() => undefined);
  if (!(await hasFullAccess())) redirect("/pricing");
  return { user, supabase, data: await reading };
}

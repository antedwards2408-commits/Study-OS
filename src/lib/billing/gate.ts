import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser, type SessionUser } from "@/lib/supabase/session-user";
import { getPaidWindow } from "./access";

// Without full access people can take practice test 1 and one mock interview without AI: every other page asks
// here first. The APIs behind those pages answer 402, and the database refuses the answers.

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

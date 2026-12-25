"use server";

import { redirect } from "next/navigation";
import { readJoinCode } from "@/lib/groups";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type JoinState = { error: string | null };

/** Takes a place in the group for the signed-in person. */
export async function joinGroup(raw: string): Promise<JoinState> {
  const code = typeof raw === "string" ? readJoinCode(raw) : null;
  if (!code) return { error: "This link doesn't work any more. Ask the person who gave it to you." };
  const { data } = await (await createClient()).auth.getUser();
  if (!data.user) redirect(`/sign-up?next=/join/${code}`);

  const failed = { error: "We couldn't add you to the group. Please try again in a moment." };
  if (!isAdminConfigured()) return failed;
  const { data: result, error } = await createAdminClient().rpc("join_group", { p_code: code, p_user: data.user.id });
  if (error) {
    console.error("[groups] join failed", error.message);
    return failed;
  }
  if (result === "full") return { error: "All places in this group are taken. Ask the person who gave you the link." };
  if (result === "closed") return { error: "This link doesn't work any more. Ask the person who gave it to you." };
  redirect("/exam");
}

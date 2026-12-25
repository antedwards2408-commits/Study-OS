"use server";

import { z } from "zod";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { notifySupport } from "@/lib/support/notify";
import { TOPICS } from "@/lib/support/topics";

const HOUR = 60 * 60 * 1000;
/** Messages one address, and everyone together, can send in an hour. */
const PER_ADDRESS = 5;
const PER_HOUR = 100;

const schema = z.object({
  topic: z.enum(TOPICS.map((topic) => topic.id)),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  message: z.string().trim().min(1).max(4000),
});

export type ContactState = {
  status: "idle" | "sent" | "error";
  message?: string;
  field?: "email" | "message";
  /** What was typed, so the form keeps it after an error. */
  values?: { topic: string; email: string; message: string };
};

export async function sendMessage(_previous: ContactState, form: FormData): Promise<ContactState> {
  const text = (name: string) => String(form.get(name) ?? "").slice(0, 5000);
  const values = { topic: text("topic"), email: text("email"), message: text("message") };
  const fail = (message: string, field?: ContactState["field"]): ContactState => ({ status: "error", message, field, values });

  const parsed = schema.safeParse(values);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    if (field === "email") return fail("Enter a valid email address.", "email");
    if (values.message.length > 4000) return fail("That is too long. Keep it under 4,000 characters.", "message");
    return fail("Write your message first.", "message");
  }

  const failed = "We couldn't send your message. Please try again in a few minutes.";
  if (!isAdminConfigured()) return fail(failed);
  const admin = createAdminClient();
  const since = new Date(Date.now() - HOUR).toISOString();
  const recent = () =>
    admin.from("support_messages").select("id", { count: "exact", head: true }).gte("created_at", since);
  const { data } = await (await createClient()).auth.getUser();
  const user = data.user;
  // Someone who is signed in is only counted themselves, so nobody else can use up their messages.
  const [mine, all] = await Promise.all([
    user ? recent().eq("user_id", user.id) : recent().eq("email", parsed.data.email),
    user ? { count: 0, error: null } : recent().is("user_id", null),
  ]);
  if (mine.error || all.error) {
    console.error("[contact] count failed", (mine.error ?? all.error)?.message);
    return fail(failed);
  }
  if ((mine.count ?? 0) >= PER_ADDRESS || (all.count ?? 0) >= PER_HOUR)
    return fail(user ? "We got several messages already. Please wait an hour and try again." : "We got several messages already. Sign in to write to us, or try again in an hour.");

  // People never see this field, but a browser may fill it in: keep the message and mark it.
  const message = { ...parsed.data, message: `${form.get("leave_empty") ? "[maybe spam] " : ""}${parsed.data.message}`.slice(0, 4000) };
  const { error } = await admin.from("support_messages").insert({ ...message, user_id: user?.id ?? null });
  if (error) {
    console.error("[contact] insert failed", error.message);
    return fail(failed);
  }
  await notifySupport({ ...message, account: user?.email ?? null });
  return { status: "sent" };
}

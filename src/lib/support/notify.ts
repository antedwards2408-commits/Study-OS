import "server-only";

import { supportEmail } from "@/lib/site";
import type { TopicId } from "./topics";

/**
 * Emails a new message to SUPPORT_EMAIL, with the visitor as the reply address. Uses the same
 * Resend account as the reminders. The message is already saved, so a failure is only logged.
 */
export async function notifySupport(message: {
  topic: TopicId;
  email: string;
  message: string;
  /** Email of the account that sent it. Null when nobody was signed in: then the address is unproven. */
  account: string | null;
}): Promise<void> {
  const to = supportEmail();
  const { RESEND_API_KEY: key, REMINDER_FROM_EMAIL: from } = process.env;
  if (!to || !key || !from) return;
  try {
    const res = await fetch(process.env.RESEND_API_URL ?? "https://api.resend.com/emails/batch", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify([
        {
          from,
          to: [to],
          reply_to: message.email,
          subject: `PassN400: ${message.topic}`,
          text: `From: ${message.email}\nSigned in as: ${message.account ?? "nobody"}\n\n${message.message}`,
        },
      ]),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Resend answered ${res.status}`);
  } catch (err) {
    console.error("[contact] email failed", err instanceof Error ? err.message : err);
  }
}

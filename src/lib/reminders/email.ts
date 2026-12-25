import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { dictionary } from "@/lib/i18n/server";
import { makeT, type Dict } from "@/lib/i18n/translate";

// Reminder emails go out through Resend's HTTP API. Without the settings below, the switch in
// Settings doesn't appear and nothing is sent. Steps: docs/reminders.md.

const config = () => {
  const { CRON_SECRET: secret, RESEND_API_KEY: key, REMINDER_FROM_EMAIL: from } = process.env;
  return secret && key && from ? { secret, key, from } : null;
};

export const remindersConfigured = (): boolean => config() !== null;

const equal = (a: string, b: string) => {
  const [x, y] = [a, b].map((s) => createHmac("sha256", "compare").update(s).digest());
  return timingSafeEqual(x, y);
};

/** Vercel sends the cron secret with every scheduled call. */
export const isCronCall = (request: Request): boolean => {
  const secret = process.env.CRON_SECRET;
  return !!secret && equal(request.headers.get("authorization") ?? "", `Bearer ${secret}`);
};

const sign = (userId: string, secret: string) =>
  createHmac("sha256", secret).update(`unsubscribe:${userId}`).digest("base64url");

/** Proves that a link came from one of our emails, so it works without signing in. */
export function validUnsubscribe(userId: string, token: string): boolean {
  const secret = process.env.CRON_SECRET;
  return !!secret && equal(token, sign(userId, secret));
}

export type Reminder = { userId: string; email: string; language: "en" | "es"; daysLeft: number | null; minutes: number };

function message(r: Reminder, origin: string, c: { secret: string; from: string }, spanish: Dict) {
  const t = makeT(r.language, r.language === "es" ? spanish : null);
  const query = `u=${r.userId}&t=${sign(r.userId, c.secret)}`;
  const stop = `${origin}/unsubscribe?${query}`;
  const when =
    r.daysLeft === null
      ? t("Your study plan for today is ready.")
      : r.daysLeft === 0
        ? t("Your interview is today. A quick look at your weak topics is enough. Good luck!")
        : r.daysLeft === 1
          ? t("1 day until your interview")
          : t("{days} days until your interview", { days: r.daysLeft });
  const lines = r.daysLeft === 0 ? [when] : [when, t("Today: {n} minutes of civics.", { n: r.minutes })];
  const button = `${origin}/exam`;
  const open = t("Open today's plan");
  const end = t("Stop these emails");
  return {
    from: c.from,
    to: [r.email],
    subject:
      r.daysLeft === null
        ? t("Time to study civics")
        : r.daysLeft === 0
          ? t("Your interview is today")
          : t("{when}: study today", { when }),
    text: `${lines.join("\n")}\n\n${open}: ${button}\n\n${end}: ${stop}\n`,
    html: `<div style="font-family:system-ui,sans-serif;font-size:16px;line-height:1.5;color:#1d1d1f">${lines
      .map((l) => `<p style="margin:0 0 12px">${l}</p>`)
      .join(
        "",
      )}<p style="margin:24px 0"><a href="${button}" style="background:#0b57d0;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none">${open}</a></p><p style="font-size:13px;color:#6e6e73">${t("You turned these on in PassN400.")} <a href="${stop}" style="color:#6e6e73">${end}</a></p></div>`,
    headers: {
      "List-Unsubscribe": `<${origin}/api/unsubscribe?${query}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}

/** Most emails one call to Resend may hold. */
export const BATCH = 100;

/** Sends up to 100 reminders at once. */
export async function sendReminders(reminders: Reminder[], origin: string): Promise<void> {
  const c = config();
  if (!c) throw new Error("reminders are not configured");
  const spanish = await dictionary("es");
  const res = await fetch(process.env.RESEND_API_URL ?? "https://api.resend.com/emails/batch", {
    method: "POST",
    headers: { Authorization: `Bearer ${c.key}`, "Content-Type": "application/json" },
    body: JSON.stringify(reminders.map((r) => message(r, origin, c, spanish))),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Resend answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

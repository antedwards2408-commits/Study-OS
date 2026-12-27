"use client";

import Link from "next/link";
import { useT } from "@/components/i18n/lang-provider";
import { freeDaysOn, lastFreeDay } from "@/lib/billing/free-days";

/** One line above the bar while everything is free. It goes away by itself. */
export function FreeDaysBanner({ signedIn }: { signedIn: boolean }) {
  const t = useT();
  if (!freeDaysOn()) return null;
  return (
    <p className="bg-brand px-4 py-1 text-center text-small text-white">
      {t("Everything is free for everyone through {date}.", { date: lastFreeDay(t.locale) })}{" "}
      <Link
        href={signedIn ? "/start" : "/sign-up"}
        className="inline-flex min-h-9 items-center font-medium text-white underline underline-offset-4"
      >
        {signedIn ? t("Open PassN400") : t("Start free")}
      </Link>
    </p>
  );
}

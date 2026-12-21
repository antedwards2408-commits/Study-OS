"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { saveTimeZone } from "@/app/(app)/exam/actions";

/**
 * Invisible: when the profile's stored time zone is missing or differs from
 * the browser's IANA zone, saves the browser's zone once and refreshes so the
 * plan's "today" and countdown use it. Covers users who never resubmit the
 * settings form.
 */
export function TimeZoneSync({ storedTimeZone }: { storedTimeZone: string | null }) {
  const router = useRouter();
  const attempted = useRef(false);

  useEffect(() => {
    if (attempted.current) return;
    let browserZone: string | undefined;
    try {
      browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      return;
    }
    if (!browserZone || browserZone === storedTimeZone) return;
    attempted.current = true;

    // No cleanup/cancel: the ref already guarantees a single attempt (also
    // under StrictMode's double effect run), and a late refresh is harmless.
    saveTimeZone(browserZone)
      .then((res) => {
        if (res.ok) router.refresh();
      })
      .catch(() => {
        // Non-fatal: the plan falls back to the stored zone / UTC.
      });
  }, [storedTimeZone, router]);

  return null;
}

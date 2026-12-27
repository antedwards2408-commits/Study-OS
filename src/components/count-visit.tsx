"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { VISIT_SOURCES, visitSource, visitSteps, type VisitSource } from "@/lib/visits";

const COUNTED = "visit-counted";
const SOURCE = "visit-source";
const SKIP = "visit-skip";

/**
 * Counts visitors without knowing who they are: each step once per tab, as one more in a daily total.
 * Opening the site once with ?skipme stops counting in that browser, for the people who run it.
 */
export function CountVisit() {
  const pathname = usePathname();
  useEffect(() => {
    try {
      const { search, host } = window.location;
      if (new URLSearchParams(search).has("skipme")) localStorage.setItem(SKIP, "1");
      if (localStorage.getItem(SKIP)) return;

      const counted = (sessionStorage.getItem(COUNTED) ?? "").split(",").filter(Boolean);
      const steps = visitSteps(pathname).filter((step) => !counted.includes(step));
      if (steps.length === 0) return;
      // Where the visit began, also for steps taken later.
      const saved = sessionStorage.getItem(SOURCE) as VisitSource | null;
      const source =
        saved && VISIT_SOURCES.includes(saved)
          ? saved
          : visitSource({ search, host, referrer: document.referrer, userAgent: navigator.userAgent });
      sessionStorage.setItem(SOURCE, source);
      sessionStorage.setItem(COUNTED, [...counted, ...steps].join(","));
      void fetch("/api/visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ steps, source }),
        keepalive: true,
      }).catch(() => undefined);
    } catch {
      // The browser keeps nothing for us: better not counted than counted on every page.
    }
  }, [pathname]);
  return null;
}

// What the visitor count knows: a step and where people came from. Pure, also for the browser.
// The same words are in migration 0014.

export const VISIT_STEPS = ["visit", "quiz", "sign_up"] as const;
export type VisitStep = (typeof VISIT_STEPS)[number];

export const VISIT_SOURCES = ["instagram", "facebook", "tiktok", "youtube", "whatsapp", "google", "other", "direct"] as const;
export type VisitSource = (typeof VISIT_SOURCES)[number];

const NAMES: readonly (readonly [RegExp, VisitSource])[] = [
  [/instagram|^ig$/i, "instagram"],
  [/facebook|^fb$|^(l|lm|m)\.me$/i, "facebook"],
  [/tiktok/i, "tiktok"],
  [/youtube|youtu\.be/i, "youtube"],
  [/whatsapp|^wa\.me$/i, "whatsapp"],
  [/(^|\.)google\./i, "google"],
];

/** Apps open links in their own browser, often without saying which page the link was on. */
const APPS: readonly (readonly [RegExp, VisitSource])[] = [
  [/Instagram/, "instagram"],
  [/FBAN|FBAV|FB_IAB/, "facebook"],
  [/musical_ly|BytedanceWebview|TikTok/i, "tiktok"],
];

const named = (name: string): VisitSource | undefined => NAMES.find(([pattern]) => pattern.test(name))?.[1];

/** `utm_source` in the link counts first, then the page before, then the app. */
export function visitSource(from: { search: string; referrer: string; host: string; userAgent: string }): VisitSource {
  const tag = new URLSearchParams(from.search).get("utm_source");
  if (tag) return named(tag) ?? (tag.toLowerCase() === "google" ? "google" : "other");
  let page = "";
  try {
    page = from.referrer ? new URL(from.referrer).hostname : "";
  } catch {
    // Not an address.
  }
  if (page === from.host) page = "";
  return named(page) ?? APPS.find(([app]) => app.test(from.userAgent))?.[1] ?? (page ? "other" : "direct");
}

const PUBLIC = /^\/(try|pricing|groups|contact|civics-questions(\/.*)?|join\/.*|sign-up)?$/;

/** The steps that opening this page means. Pages for people with an account count nothing. */
export function visitSteps(pathname: string): VisitStep[] {
  if (!PUBLIC.test(pathname)) return [];
  return pathname === "/try" ? ["visit", "quiz"] : pathname === "/sign-up" ? ["visit", "sign_up"] : ["visit"];
}

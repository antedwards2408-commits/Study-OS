import type { Lang, T } from "@/lib/i18n/translate";

// What the official English says, in the learner's own language: questions, answers, explanations,
// practice sentences and what the officer says. The test is in English, so this never replaces
// the English; it stands next to it. Checked by scripts/help-selftest.ts. Safe to import anywhere.

/** Texts by their exact English. A question that changes shows no old translation. */
export type Help = {
  /** USCIS's own translation of the 100 questions of the 2008 test. */
  official: Record<string, string>;
  /** Ours, for everything USCIS has no translation of. */
  ours: Record<string, string>;
};
export type HelpText = { text: string; official: boolean };

/** Only the language that is asked for is loaded. */
const FILES: Record<Exclude<Lang, "en">, () => Promise<{ default: Help }>> = {
  es: () => import("./es.json"),
  zh: () => import("./zh.json"),
  tl: () => import("./tl.json"),
  vi: () => import("./vi.json"),
  ar: () => import("./ar.json"),
  ht: () => import("./ht.json"),
  ko: () => import("./ko.json"),
  ru: () => import("./ru.json"),
  pt: () => import("./pt.json"),
  hi: () => import("./hi.json"),
};

export const loadHelp = async (lang: Lang): Promise<Help | null> => (lang === "en" ? null : (await FILES[lang]()).default);

export function findHelp(help: Help | null | undefined, english: string): HelpText | null {
  if (!help) return null;
  if (Object.hasOwn(help.official, english)) return { text: help.official[english], official: true };
  if (Object.hasOwn(help.ours, english)) return { text: help.ours[english], official: false };
  return null;
}

/** An explanation without its last line, which names the USCIS page it is from. */
export function splitSource(explanation: string): { body: string; source: string } {
  const at = explanation.lastIndexOf("\n\nFrom the USCIS");
  return at === -1
    ? { body: explanation.trim(), source: "" }
    : { body: explanation.slice(0, at).trim(), source: explanation.slice(at).trim() };
}

const LISTED = /^This is the answer USCIS listed on (.+? \d{4})\. It can change\. /;
const STATE = /^For (.+)\. You can change your state on the Your state page\.$/;

/** The note next to an answer. Two kinds have a date or a state in them. */
export function findNoteHelp(help: Help | null | undefined, note: string, t: T): HelpText | null {
  if (t.lang === "en") return null;
  const listed = LISTED.exec(note)?.[1];
  if (listed) {
    const day = new Date(`${listed} 12:00 UTC`);
    const date = Number.isNaN(day.getTime()) ? listed : day.toLocaleDateString(t.locale, { dateStyle: "long", timeZone: "UTC" });
    return {
      text: t("This is the answer USCIS listed on {date}. It can change, so check uscis.gov/citizenship/testupdates before your interview.", { date }),
      official: false,
    };
  }
  const state = STATE.exec(note)?.[1];
  if (state) return { text: t("For {state}. You can change your state on the “Your state” page.", { state }), official: false };
  return findHelp(help, note);
}

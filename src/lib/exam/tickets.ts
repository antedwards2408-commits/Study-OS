import "server-only";

import { loadHelp, findHelp } from "./help";
import { CIVICS_2025 } from "./civics";
import { getQuestionPages } from "./question-pages";
import type { Lang } from "@/lib/i18n/languages";

/** A question in the ticket machine on the landing page. */
export type TicketQuestion = {
  /** Its official number, which is on the ticket. */
  number: number;
  stem: string;
  /** What the question means in the visitor's language. */
  meaning?: string;
  accepted: string[];
  need: number;
};

/** The first ticket is already pulled: a short question with an answer many people know. */
const FIRST = 122;

/**
 * The 2025 questions with one answer for everyone, in a random order. Left out: the ones whose
 * answer depends on the state, or on who is in office. Empty when they can't be loaded.
 */
export async function loadTickets(lang: Lang): Promise<TicketQuestion[]> {
  try {
    const [pages, help] = await Promise.all([getQuestionPages(CIVICS_2025), loadHelp(lang)]);
    const tickets = pages
      .filter((q) => !CIVICS_2025.local.includes(q.number) && !q.note?.startsWith("This is the answer USCIS listed on"))
      .map(({ number, stem, accepted, need }) => ({ number, stem, accepted, need, meaning: findHelp(help, stem)?.text }));
    for (let i = tickets.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [tickets[i], tickets[j]] = [tickets[j], tickets[i]];
    }
    const first = tickets.findIndex((q) => q.number === FIRST);
    if (first > 0) tickets.unshift(...tickets.splice(first, 1));
    return tickets;
  } catch (err) {
    console.error("[tickets]", err instanceof Error ? err.message : err);
    return [];
  }
}

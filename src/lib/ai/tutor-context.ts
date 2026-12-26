import "server-only";

import { asReference, type Passage } from "@/lib/ai/uscis/search";
import { LANGUAGES } from "@/lib/i18n/languages";
import { getLang } from "@/lib/i18n/server";
import { findHelp, loadHelp } from "@/lib/exam/help";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getOfficials } from "@/lib/gov/officials";
import { getLearnerSettings } from "@/lib/learner/settings";
import { topicById, type CivicsTest } from "@/lib/exam/civics";
import { localAnswers, localKind } from "@/lib/exam/local-answers";
import { getCategoryMastery, getExamProfile, getWithheldQuestionIds } from "@/lib/exam/queries";
import { daysUntil } from "@/lib/exam/planner";
import { questionsOf } from "@/lib/exam/live-questions";
import type { Question } from "@/types/exam";

// What the tutor gets to read before it answers: official USCIS texts and test questions that match
// what was asked, and the learner's own results.

const MATCHES = 6;
const MISSED = 6;
const FROM_WEAKEST = 4;
const ATTEMPTS_READ = 200;

const COMMON = new Set(
  "a an the of to in on at for and or is are was were be been do does did has have had it its this that these those what who whom whose which when where why how many much name one two three can could would should will may i you we they he she me my your our their about with from by as if not no yes tell explain mean means please help test question questions answer answers civics states united".split(
    " ",
  ),
);

/** Chinese has no spaces, and Korean joins endings to a word: there every two characters count as one. */
const pairs = (word: string): string[] =>
  /^[\p{Script=Han}\p{Script=Hangul}]{3,}$/u.test(word)
    ? Array.from({ length: [...word].length - 1 }, (_, i) => [...word].slice(i, i + 2).join(""))
    : [word];

function keywords(text: string): Set<string> {
  const words = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f’']/g, "")
    .normalize("NFC")
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .flatMap(pairs);
  // A plain "s" at the end is dropped, so "senators" finds "senator".
  return new Set(words.filter((w) => w.length > 1 && !COMMON.has(w)).map((w) => w.replace(/(?<=[a-z]{3})s$/, "")));
}

/** Questions that share the most telling words with `text`; rare words count more. */
export function findQuestions(
  questions: readonly Question[],
  text: string,
  limit = MATCHES,
  /** The same text in the learner's language. */
  translate: (english: string) => string = () => "",
): Question[] {
  const wanted = keywords(text);
  if (wanted.size === 0) return [];
  const docs = questions.map((q) => ({
    q,
    stem: keywords(`${q.stem} ${translate(q.stem)}`),
    answer: keywords(q.type === "short_answer" ? q.answer.accepted.map((a) => `${a} ${translate(a)}`).join(" ") : ""),
  }));
  const weight = new Map(
    [...wanted].map((w) => [
      w,
      Math.log((docs.length + 1) / (1 + docs.filter((d) => d.stem.has(w) || d.answer.has(w)).length)),
    ]),
  );
  return docs
    .map(({ q, stem, answer }) => ({
      q,
      score: [...wanted].reduce(
        (sum, w) => sum + (weight.get(w) ?? 0) * (stem.has(w) ? 1 : answer.has(w) ? 0.6 : 0),
        0,
      ),
    }))
    .filter((d) => d.score > 1)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((d) => d.q);
}

function line(q: Question): string {
  if (q.type !== "short_answer") return `- ${q.stem}`;
  const { accepted, note } = q.answer;
  const answers = accepted.length > 0 ? accepted.slice(0, 12).join("; ") : "depends on where the learner lives";
  return `- ${q.stem} Official answer${accepted.length > 1 ? "s" : ""}: ${answers}.${q.options.need > 1 ? ` (${q.options.need} needed)` : ""}${note && accepted.length > 0 ? ` Note: ${note}` : ""}`;
}

/** Reference text for one question to the tutor. Never throws: the tutor also works without it. */
export async function tutorContext(
  supabase: SupabaseClient<Database>,
  userId: string,
  test: CivicsTest,
  question: string,
  /** What lookUp() found for it. */
  uscis: { passages: readonly Passage[]; read: string },
): Promise<string> {
  const parts: string[] = [];
  parts.push(
    uscis.passages.length > 0
      ? `Official USCIS texts that may fit what they ask, word for word, read on ${uscis.read}:\n\n${asReference(uscis.passages)}`
      : "No USCIS text about the form, the rules or the process was found for this question.",
  );
  const [settings, lang] = await Promise.all([getLearnerSettings().catch(() => null), getLang()]);
  try {
    const all = await questionsOf(test);

    parts.push(`The learner takes the ${test.name}: up to ${test.asked} questions, ${test.need} right to pass.`);

    // They may ask in the language they read the site in.
    const help = await loadHelp(lang).catch(() => null);
    const matches = findQuestions(all, question, MATCHES, (english) => findHelp(help, english)?.text ?? "");
    if (matches.length > 0) {
      parts.push(
        `Official questions that may fit what they ask (from the USCIS list, more reliable than your memory):\n${matches.map(line).join("\n")}`,
      );
    }

    const { state } = settings ?? {};
    if (state && matches.some((q) => localKind(q.id))) {
      const officials = await getOfficials(state.code);
      const known = (["capital", "governor", "senators", "representative"] as const)
        .map((kind) => [kind, localAnswers(kind, state, officials)] as const)
        .filter(([, answers]) => answers.length > 0)
        .map(([kind, answers]) => `${kind}: ${answers.join("; ").replace(/[()]/g, "")}`);
      parts.push(
        `The learner lives in ${state.name}. ${known.join(". ")}. These names are from official lists read today.`,
      );
    }

    parts.push(await learnerPart(supabase, userId, test, all));
  } catch (err) {
    console.error("[tutor] context failed", err instanceof Error ? err.message : err);
  }
  const spoken = LANGUAGES[lang].english;
  if (spoken !== "English") {
    parts.push(
      `Explain in simple ${spoken}. Always give the test question and its official answer in English too, because the interview is in English.`,
    );
  }
  return parts.filter(Boolean).join("\n\n");
}

/** Results of this learner: interview date, weakest topics, questions missed last. */
async function learnerPart(
  supabase: SupabaseClient<Database>,
  userId: string,
  test: CivicsTest,
  all: readonly Question[],
): Promise<string> {
  const [profile, mastery, withheld, attempts] = await Promise.all([
    getExamProfile(supabase, userId),
    getCategoryMastery(supabase, userId),
    getWithheldQuestionIds(supabase, userId),
    supabase
      .from("attempts")
      .select("question_id, correct")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(ATTEMPTS_READ),
  ]);
  const byId = new Map(all.map((q) => [q.id, q]));
  const hidden = new Set(withheld);

  // The latest answer to each question decides.
  const latest = new Map<string, boolean>();
  for (const a of attempts.data ?? []) if (!latest.has(a.question_id)) latest.set(a.question_id, a.correct);
  const missed = [...latest].flatMap(([id, correct]) => {
    const q = byId.get(id);
    return !correct && q && !hidden.has(id) ? [q] : [];
  });

  const topics = test.topics.flatMap((t) => {
    const m = mastery.find((row) => row.category_id === t.id);
    return m && m.attempts_count > 0 ? [{ topic: t, ability: Number(m.ability), count: m.attempts_count }] : [];
  });
  topics.sort((a, b) => a.ability - b.ability);

  const days = daysUntil(profile?.exam_date ?? null, new Date(), profile?.time_zone ?? undefined);
  const out = [
    "About this learner, from their practice in the app. Use it when it helps, for example when they ask what to study.",
  ];
  if (days !== null && days >= 0) out.push(`Interview: ${days === 0 ? "today" : `in ${days} days`}.`);
  if (topics.length > 0) {
    out.push(
      `Weakest topics so far, weakest first: ${topics
        .slice(0, 3)
        .map((t) => topicById(t.topic.id)?.name)
        .join("; ")}.`,
    );
  } else {
    out.push("They have not answered enough questions yet to know their weak topics. Suggest the diagnostic.");
  }
  if (missed.length > 0) out.push(`Questions they missed last:\n${missed.slice(0, MISSED).map(line).join("\n")}`);
  const weakest = topics[0]?.topic.id;
  const more = all
    .filter((q) => q.category_id === weakest && !missed.includes(q) && !hidden.has(q.id))
    .slice(0, FROM_WEAKEST);
  if (more.length > 0)
    out.push(`Other official questions from their weakest topic, to quiz them with:\n${more.map(line).join("\n")}`);
  return out.join("\n");
}

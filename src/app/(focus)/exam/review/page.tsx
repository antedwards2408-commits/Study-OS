import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { trustedClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { getActiveTest, getWithheldQuestionIds } from "@/lib/exam/queries";
import { parseCaseScenario, safeParseQuestion } from "@/lib/exam/schemas";
import { questionRange, topicById, type CivicsTest } from "@/lib/exam/civics";
import { withLocalAnswer } from "@/lib/exam/local-answers";
import type { CaseScenario, Question, QuestionResponse, QuestionRow } from "@/types/exam";
import { ReviewSession, type ReviewItem } from "@/components/exam/review/review-session";

export const metadata: Metadata = { title: "Mistake review" };

const MAX_DUE_ITEMS = 50;
/** Keeps the "not in" list valid when it would be empty. */
const NO_ID = "00000000-0000-0000-0000-000000000000";

type Client = Awaited<ReturnType<typeof createClient>>;
type Entry = {
  questionId: string;
  response: QuestionResponse | null;
  lapses: number;
  flagged: boolean;
  missed: boolean;
};

/** Due cards from the spaced-repetition queue, with the latest wrong response to each. */
async function dueEntries(supabase: Client, userId: string, test: CivicsTest): Promise<Entry[]> {
  const withheld = await getWithheldQuestionIds(supabase, userId);
  const [firstId, lastId] = questionRange(test);
  const { data: due, error } = await supabase
    .from("review_queue")
    .select("question_id, lapses")
    .eq("user_id", userId)
    .gte("question_id", firstId)
    .lte("question_id", lastId)
    .lte("due_at", new Date().toISOString())
    .not("question_id", "in", `(${[NO_ID, ...withheld].join(",")})`)
    .order("due_at")
    .limit(MAX_DUE_ITEMS);
  if (error) throw new Error(`Couldn't load your review queue: ${error.message}`);
  if (!due || due.length === 0) return [];

  const { data: attempts } = await supabase
    .from("attempts")
    .select("question_id, response, correct")
    .eq("user_id", userId)
    .in("question_id", due.map((r) => r.question_id))
    .order("created_at", { ascending: false })
    .limit(MAX_DUE_ITEMS * 10);

  // Latest wrong response per question; fall back to the latest response at all.
  const lastWrong = new Map<string, QuestionResponse>();
  const lastAny = new Map<string, QuestionResponse>();
  for (const a of attempts ?? []) {
    if (!lastAny.has(a.question_id)) lastAny.set(a.question_id, a.response);
    if (!a.correct && !lastWrong.has(a.question_id)) lastWrong.set(a.question_id, a.response);
  }

  return due.map((r) => ({
    questionId: r.question_id,
    response: lastWrong.get(r.question_id) ?? lastAny.get(r.question_id) ?? null,
    lapses: r.lapses,
    flagged: false,
    missed: true,
  }));
}

/** Missed and flagged questions of one finished session, in the order they were answered. */
async function sessionEntries(
  supabase: Client,
  userId: string,
  sessionId: string,
  flagged: Set<string>,
): Promise<Entry[]> {
  const { data: session } = await supabase
    .from("exam_sessions")
    .select("id, finished_at")
    .eq("id", sessionId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!session) notFound();
  // Answers stay hidden until the session is over.
  if (!session.finished_at) redirect(`/exam/session/${session.id}`);

  const { data: attempts, error } = await supabase
    .from("attempts")
    .select("question_id, response, correct")
    .eq("user_id", userId)
    .eq("session_id", session.id)
    .order("created_at");
  if (error) throw new Error(`Couldn't load this session's answers: ${error.message}`);

  return (attempts ?? [])
    .filter((a) => !a.correct || flagged.has(a.question_id))
    .map((a) => ({
      questionId: a.question_id,
      response: a.response,
      lapses: 0,
      flagged: flagged.has(a.question_id),
      missed: !a.correct,
    }));
}

// Mistake review. Without a query it walks the due review_queue cards and asks for a
// recall grade; with `?session=` it walks one finished session's missed and flagged
// questions, answers shown, without changing the schedule.
// Sending the key to the browser is fine here: the learner has already answered
// every question on this page.
export default async function ExamReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const query = await searchParams;
  const sessionId = typeof query.session === "string" ? query.session : null;
  const flaggedQuery = typeof query.flagged === "string" ? query.flagged : "";

  const supabase = await createClient();
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  const entries = sessionId
    ? await sessionEntries(supabase, user.id, sessionId, new Set(flaggedQuery.split(",").filter(Boolean)))
    : await dueEntries(supabase, user.id, await getActiveTest(supabase, user.id));

  const questionById = new Map<string, ReturnType<typeof safeParseQuestion>>();
  const scenarioById = new Map<string, CaseScenario>();
  if (entries.length > 0) {
    // Every id comes from the learner's own answers, so showing the key is safe.
    const trusted = trustedClient(supabase);
    const { data: rows, error } = await trusted
      .from("questions")
      .select("*")
      .eq("status", "live")
      .in("id", entries.map((e) => e.questionId));
    if (error) throw new Error(`Couldn't load your questions: ${error.message}`);
    const questions = (rows ?? []) as QuestionRow[];
    for (const row of questions) questionById.set(row.id, safeParseQuestion(row));

    const caseIds = [...new Set(questions.flatMap((q) => (q.case_study_id ? [q.case_study_id] : [])))];
    const cases =
      caseIds.length > 0
        ? await trusted.from("case_studies").select("id, scenario").in("id", caseIds)
        : { data: [] };
    for (const c of cases.data ?? []) {
      const scenario = parseCaseScenario(c.scenario);
      if (scenario) scenarioById.set(c.id, scenario);
    }
  }

  const local = new Map<string, Question>();
  await Promise.all(
    [...questionById].map(async ([id, q]) => {
      if (q.ok) local.set(id, await withLocalAnswer(q.question));
    }),
  );

  const items: ReviewItem[] = [];
  for (const e of entries) {
    const q = local.get(e.questionId);
    if (!q) continue; // retired / invalid questions are skipped
    items.push({
      question: q,
      lastResponse: e.response && e.response.type === q.type ? e.response : null,
      categoryName: topicById(q.category_id)?.name ?? "Civics",
      scenario: q.case_study_id ? (scenarioById.get(q.case_study_id) ?? null) : null,
      lapses: e.lapses,
      flagged: e.flagged,
      missed: e.missed,
    });
  }

  const resultsHref = sessionId
    ? `/exam/sessions/${sessionId}/results${flaggedQuery ? `?flagged=${encodeURIComponent(flaggedQuery)}` : ""}`
    : null;

  return <ReviewSession key={sessionId ?? "due"} items={items} sessionId={sessionId} resultsHref={resultsHref} unavailable={entries.length - items.length} />;
}

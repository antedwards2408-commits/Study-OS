import { ArrowLeft, PartyPopper } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { safeParseQuestion } from "@/lib/exam/schemas";
import { NCLEX_RN_CATEGORIES } from "@/lib/exam/constants";
import type { QuestionResponse, QuestionRow } from "@/types/exam";
import { EmptyState } from "@/components/ui/empty-state";
import { LinkButton } from "@/components/ui/button";
import { ReviewSession, type ReviewItem } from "@/components/exam/review/review-session";

const MAX_ITEMS = 50;

// Mistake review. Loads the user's due review_queue cards together with the
// full question (answer + rationale) and their most recent wrong response.
// Sending the key to the browser is fine here: every card in the queue is a
// question the learner has already answered.
export default async function ExamReviewPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return <EmptyState title="Sign in to review your mistakes" />;
  }

  const { data: dueRows, error: dueError } = await supabase
    .from("review_queue")
    .select("question_id, due_at, state, lapses")
    .eq("user_id", user.id)
    .lte("due_at", new Date().toISOString())
    .order("due_at")
    .limit(MAX_ITEMS);
  if (dueError) throw new Error(`Couldn't load your review queue: ${dueError.message}`);

  const due = dueRows ?? [];
  const questionIds = due.map((r) => r.question_id);

  const [questionsRes, attemptsRes, categoriesRes] =
    questionIds.length > 0
      ? await Promise.all([
          supabase.from("questions").select("*").in("id", questionIds),
          supabase
            .from("attempts")
            .select("question_id, response, correct, created_at")
            .eq("user_id", user.id)
            .in("question_id", questionIds)
            .order("created_at", { ascending: false })
            .limit(MAX_ITEMS * 10),
          supabase.from("exam_categories").select("id, name"),
        ])
      : [null, null, null];

  const questionById = new Map<string, ReturnType<typeof safeParseQuestion>>();
  for (const row of (questionsRes?.data ?? []) as QuestionRow[]) {
    questionById.set(row.id, safeParseQuestion(row));
  }

  // Latest wrong response per question; fall back to the latest response at all.
  const lastWrong = new Map<string, QuestionResponse>();
  const lastAny = new Map<string, QuestionResponse>();
  for (const a of attemptsRes?.data ?? []) {
    if (!lastAny.has(a.question_id)) lastAny.set(a.question_id, a.response);
    if (!a.correct && !lastWrong.has(a.question_id)) lastWrong.set(a.question_id, a.response);
  }

  const categoryName = new Map<string, string>(
    (categoriesRes?.data ?? NCLEX_RN_CATEGORIES).map((c) => [c.id, c.name]),
  );

  const items: ReviewItem[] = [];
  for (const r of due) {
    const parsed = questionById.get(r.question_id);
    if (!parsed?.ok) continue; // retired / invalid questions are skipped
    const q = parsed.question;
    const response = lastWrong.get(q.id) ?? lastAny.get(q.id) ?? null;
    items.push({
      question: q,
      lastResponse: response && response.type === q.type ? response : null,
      categoryName: categoryName.get(q.category_id) ?? "NCLEX-RN",
      lapses: r.lapses,
      isNew: r.state === "new",
    });
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div>
        <LinkButton href="/exam" variant="ghost" size="sm" className="-ml-3 mb-2">
          <ArrowLeft className="h-4 w-4" /> Exam home
        </LinkButton>
        <h1 className="text-xl font-semibold text-foreground">Mistake review</h1>
        <p className="text-sm text-muted mt-1">
          Questions you missed, spaced out so they stick. Recall the answer, check it, then rate how
          well you knew it.
        </p>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<PartyPopper className="h-8 w-8" />}
          title="Nothing due right now"
          description="Missed questions come back here on a spaced schedule. Keep practising and check back later."
          action={<LinkButton href="/exam">Back to exam home</LinkButton>}
        />
      ) : (
        <ReviewSession items={items} />
      )}
    </div>
  );
}

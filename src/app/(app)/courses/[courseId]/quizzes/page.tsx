import { createClient } from "@/lib/supabase/server";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { RowLink, RowList, Section } from "@/components/ui/list";
import { GenerateQuizForm } from "@/components/quizzes/generate-quiz-form";
import { MakeFromList } from "@/components/materials/make-from-list";

export default async function QuizzesPage({ params }: PageProps<"/courses/[courseId]/quizzes">) {
  const { courseId } = await params;
  const supabase = await createClient();

  const [{ data: materials }, { data: quizzes }] = await Promise.all([
    supabase
      .from("materials")
      .select("id, title, status")
      .eq("course_id", courseId)
      .order("created_at", { ascending: false }),
    supabase
      .from("quizzes")
      .select("id, title, material_id, created_at")
      .eq("course_id", courseId)
      .order("created_at", { ascending: false }),
  ]);

  const materialList = materials ?? [];
  const quizList = quizzes ?? [];
  const quizIds = quizList.map((q) => q.id);

  const { data: questions } =
    quizIds.length > 0
      ? await supabase.from("quiz_questions").select("id, quiz_id").in("quiz_id", quizIds)
      : { data: [] as { id: string; quiz_id: string }[] };

  const { data: attempts } = await supabase
    .from("quiz_attempts")
    .select("id, quiz_id, score, total, completed_at")
    .eq("course_id", courseId)
    .not("completed_at", "is", null)
    .order("completed_at", { ascending: false });

  const questionCountByQuiz = new Map<string, number>();
  for (const q of questions ?? []) {
    questionCountByQuiz.set(q.quiz_id, (questionCountByQuiz.get(q.quiz_id) ?? 0) + 1);
  }

  const attemptsByQuiz = new Map<
    string,
    { id: string; score: number; total: number; completed_at: string | null }[]
  >();
  for (const a of attempts ?? []) {
    const arr = attemptsByQuiz.get(a.quiz_id) ?? [];
    arr.push(a);
    attemptsByQuiz.set(a.quiz_id, arr);
  }

  const materialTitleById = new Map(materialList.map((m) => [m.id, m.title]));

  if (materialList.length === 0 && quizList.length === 0) {
    return (
      <EmptyState
        title="Add material first"
        description="Quizzes are made from your own notes and PDFs."
        action={<LinkButton href={`/courses/${courseId}/materials`}>Add material</LinkButton>}
      />
    );
  }

  return (
    <div className="flex flex-col gap-12">
      {quizList.length > 0 && (
        <Section title="Quizzes" description="Open one to take it or see past attempts.">
          <RowList>
            {quizList.map((quiz) => {
              const latest = attemptsByQuiz.get(quiz.id)?.[0];
              const count = questionCountByQuiz.get(quiz.id) ?? 0;
              const source = quiz.material_id ? materialTitleById.get(quiz.material_id) : undefined;
              return (
                <RowLink
                  key={quiz.id}
                  href={`/courses/${courseId}/quizzes/${quiz.id}`}
                  title={quiz.title}
                  meta={`${count} ${count === 1 ? "question" : "questions"}${source ? `, from ${source}` : ""}`}
                  trailing={
                    latest ? (
                      <span className="text-right text-small text-muted">
                        Last score{" "}
                        <span className="font-mono tabular-nums text-foreground">
                          {latest.score}/{latest.total}
                        </span>
                      </span>
                    ) : (
                      <span className="text-small text-muted">New</span>
                    )
                  }
                />
              );
            })}
          </RowList>
        </Section>
      )}

      {materialList.length > 0 && (
        <Section
          title="Make a quiz"
          description="AI writes multiple-choice questions from your text. Check any that look wrong against it."
        >
          <MakeFromList
            rows={materialList.map((material) => ({
              id: material.id,
              title: material.title,
              status: material.status,
              actions: (
                <GenerateQuizForm
                  materialId={material.id}
                  courseId={courseId}
                  title={material.title}
                  label="Make quiz"
                />
              ),
            }))}
          />
        </Section>
      )}
    </div>
  );
}

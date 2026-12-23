import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { FlashcardStudySession, type StudyCard } from "@/components/flashcards/flashcard-study-session";

export default async function FlashcardsStudyPage({
  params,
  searchParams,
}: PageProps<"/courses/[courseId]/flashcards/study">) {
  const { courseId } = await params;
  const sp = await searchParams;
  const materialId = typeof sp.materialId === "string" ? sp.materialId : undefined;

  const supabase = await createClient();
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  let query = supabase
    .from("flashcards")
    .select("id, question, answer, difficulty, topic_id, material_id")
    .eq("course_id", courseId)
    .order("created_at", { ascending: true });

  if (materialId) {
    query = query.eq("material_id", materialId);
  }

  const [{ data: course }, { data: flashcards }, { data: topics }] = await Promise.all([
    supabase.from("courses").select("id").eq("id", courseId).maybeSingle(),
    query,
    supabase.from("topics").select("id, name").eq("course_id", courseId),
  ]);

  if (!course) notFound();

  const topicNameById = new Map((topics ?? []).map((t) => [t.id, t.name]));

  const cards: StudyCard[] = (flashcards ?? []).map((card) => ({
    id: card.id,
    question: card.question,
    answer: card.answer,
    difficulty: card.difficulty,
    topicName: card.topic_id ? topicNameById.get(card.topic_id) ?? null : null,
  }));

  return <FlashcardStudySession courseId={courseId} cards={cards} />;
}

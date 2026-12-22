import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/list";
import { GenerateFlashcardsForm } from "@/components/flashcards/generate-flashcards-form";
import { MakeFromList } from "@/components/materials/make-from-list";

export default async function FlashcardsPage({ params }: PageProps<"/courses/[courseId]/flashcards">) {
  const { courseId } = await params;
  const supabase = await createClient();

  const [{ data: materials }, { data: flashcards }] = await Promise.all([
    supabase
      .from("materials")
      .select("id, title, status")
      .eq("course_id", courseId)
      .order("created_at", { ascending: false }),
    supabase.from("flashcards").select("id, material_id, difficulty").eq("course_id", courseId),
  ]);

  const materialList = materials ?? [];
  const cardList = flashcards ?? [];

  const countsByMaterial = new Map<string, number>();
  for (const card of cardList) {
    countsByMaterial.set(card.material_id, (countsByMaterial.get(card.material_id) ?? 0) + 1);
  }

  if (materialList.length === 0) {
    return (
      <EmptyState
        title="Add material first"
        description="Flashcards are made from your own notes and PDFs."
        action={<LinkButton href={`/courses/${courseId}/materials`}>Add material</LinkButton>}
      />
    );
  }

  const studyHref = `/courses/${courseId}/flashcards/study`;

  return (
    <div className="flex flex-col gap-12">
      {cardList.length > 0 && (
        <Card className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-title-2 text-foreground">
              {cardList.length} {cardList.length === 1 ? "card" : "cards"}
            </h2>
            <p className="mt-1 text-body text-muted">Everything in this course, one card at a time.</p>
          </div>
          <LinkButton href={studyHref} className="shrink-0">
            Study all
          </LinkButton>
        </Card>
      )}

      <Section
        title="From your materials"
        description="AI writes the cards from your text. Check any that look wrong against it."
      >
        <MakeFromList
          rows={materialList.map((material) => {
            const count = countsByMaterial.get(material.id) ?? 0;
            return {
              id: material.id,
              title: material.title,
              status: material.status,
              meta: count > 0 ? `${count} ${count === 1 ? "card" : "cards"}` : "No cards yet",
              actions: (
                <>
                  {count > 0 && (
                    <LinkButton href={`${studyHref}?materialId=${material.id}`} variant="secondary" size="sm">
                      Study<span className="sr-only"> {material.title}</span>
                    </LinkButton>
                  )}
                  <GenerateFlashcardsForm
                    materialId={material.id}
                    courseId={courseId}
                    title={material.title}
                    label={count > 0 ? "Make more" : "Make cards"}
                  />
                </>
              ),
            };
          })}
        />
      </Section>
    </div>
  );
}

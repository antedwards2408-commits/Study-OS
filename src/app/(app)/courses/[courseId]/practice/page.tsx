import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/list";
import { MasteryList, answersLabel } from "@/components/course/topic-list";

interface TopicWithMastery {
  id: string;
  name: string;
  description: string | null;
  mastery: number | null;
  attemptsCount: number;
}

export default async function PracticePage(props: PageProps<"/courses/[courseId]/practice">) {
  const { courseId } = await props.params;
  const supabase = await createClient();

  const [{ data: topics }, { data: masteryRows }] = await Promise.all([
    supabase
      .from("topics")
      .select("id, name, description")
      .eq("course_id", courseId)
      .order("name"),
    supabase
      .from("topic_mastery")
      .select("topic_id, mastery, attempts_count")
      .eq("course_id", courseId),
  ]);

  const masteryByTopic = new Map((masteryRows ?? []).map((row) => [row.topic_id, row]));

  const combined: TopicWithMastery[] = (topics ?? []).map((topic) => {
    const row = masteryByTopic.get(topic.id);
    return {
      id: topic.id,
      name: topic.name,
      description: topic.description,
      mastery: row ? Number(row.mastery) : null,
      attemptsCount: row?.attempts_count ?? 0,
    };
  });

  // Weakest-first: topics never attempted have no mastery signal yet, so they
  // need attention just as much as (if not more than) a known-weak topic -
  // they're sorted ahead of any attempted topic, then by ascending mastery.
  combined.sort((a, b) => {
    if (a.mastery === null && b.mastery === null) return a.name.localeCompare(b.name);
    if (a.mastery === null) return -1;
    if (b.mastery === null) return 1;
    return a.mastery - b.mastery;
  });

  if (combined.length === 0) {
    return (
      <EmptyState
        title="No topics yet"
        description="We find topics in the materials you add, and practice follows them."
        action={<LinkButton href={`/courses/${courseId}/materials`}>Add material</LinkButton>}
      />
    );
  }

  const first = combined[0];

  return (
    <div className="flex flex-col gap-12">
      <Card className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <p className="text-small text-muted">Start here</p>
          <h2 className="mt-1 text-title-2 wrap-anywhere text-foreground">{first.name}</h2>
          <p className="mt-1 text-body text-muted">
            {first.mastery === null
              ? "You haven't practiced this one yet."
              : `Your weakest topic, at ${Math.round(first.mastery)}%.`}
          </p>
        </div>
        <LinkButton href={`/courses/${courseId}/practice/${first.id}`} className="shrink-0">
          Practice
        </LinkButton>
      </Card>

      <Section title="All topics" description="New topics first, then weakest to strongest.">
        <MasteryList
          rows={combined.map((topic) => ({
            id: topic.id,
            href: `/courses/${courseId}/practice/${topic.id}`,
            name: topic.name,
            meta: [topic.attemptsCount > 0 && answersLabel(topic.attemptsCount), topic.description].filter(Boolean).join(". "),
            mastery: topic.mastery,
          }))}
        />
      </Section>
    </div>
  );
}

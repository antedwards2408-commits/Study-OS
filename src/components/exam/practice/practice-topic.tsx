import { Lock } from "lucide-react";
import { StartSessionButton } from "@/components/exam/start-session-button";
import { LinkButton } from "@/components/ui/button";
import { getT } from "@/lib/i18n/server";

/** Starts practice on one topic. Without full access it has a lock and leads to the $10 page. */
export async function PracticeTopic({ topicId, name, locked }: { topicId: string; name?: string; locked: boolean }) {
  const t = await getT();
  if (locked) {
    return (
      <LinkButton href="/pricing" variant="secondary" size="sm">
        <Lock className="h-4 w-4" strokeWidth={1.5} aria-hidden />
        <span>
          {t.rich("Practice{value}", {
            value: <span className="sr-only">{" "}{t("{name}, needs full access", { name: t(name ?? "") })}</span>,
          })}
        </span>
      </LinkButton>
    );
  }
  return (
    <StartSessionButton mode="practice" categoryId={topicId} variant="secondary" size="sm">
      {t.rich("Practice{value}", { value: <span className="sr-only"> {t(name ?? "")}</span> })}
    </StartSessionButton>
  );
}

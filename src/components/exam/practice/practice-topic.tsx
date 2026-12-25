import { Lock } from "lucide-react";
import { StartSessionButton } from "@/components/exam/start-session-button";
import { LinkButton } from "@/components/ui/button";

/** Starts practice on one topic. Without full access it has a lock and leads to the $10 page. */
export function PracticeTopic({ topicId, name, locked }: { topicId: string; name?: string; locked: boolean }) {
  if (locked) {
    return (
      <LinkButton href="/pricing" variant="secondary" size="sm">
        <Lock className="h-4 w-4" strokeWidth={1.5} aria-hidden />
        <span>
          Practice<span className="sr-only"> {name}, needs full access</span>
        </span>
      </LinkButton>
    );
  }
  return (
    <StartSessionButton mode="practice" categoryId={topicId} variant="secondary" size="sm">
      Practice<span className="sr-only"> {name}</span>
    </StartSessionButton>
  );
}

import { CheckCircle2, XCircle } from "lucide-react";
import { RowList } from "@/components/ui/list";
import { PARTS, PART_NAMES, passedParts, type InterviewPart, type InterviewScores } from "@/lib/interview/scores";

function detail(part: InterviewPart, s: InterviewScores): string {
  switch (part) {
    case "speaking":
      return `The officer understood ${s.speaking.clear} of ${s.speaking.asked} answers`;
    case "civics":
      return `${s.civics.correct} right of ${s.civics.asked} asked, ${s.civics.need} needed`;
    default: {
      const { passed, tries } = s[part];
      return passed ? `Right on try ${tries} of 3` : `None right in ${tries} tries`;
    }
  }
}

/** One line per part of the interview. */
export function PartScores({ scores }: { scores: InterviewScores }) {
  const passed = passedParts(scores);
  return (
    <RowList>
      {PARTS.map((part) => {
        const Icon = passed[part] ? CheckCircle2 : XCircle;
        return (
          <li key={part} className="flex items-center justify-between gap-4 py-4">
            <div className="min-w-0">
              <p className="text-body font-medium text-foreground">{PART_NAMES[part]}</p>
              <p className="mt-1 text-small tabular-nums text-muted">{detail(part, scores)}</p>
            </div>
            <span
              className={`flex shrink-0 items-center gap-2 text-small font-medium ${passed[part] ? "text-success" : "text-danger"}`}
            >
              <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
              {passed[part] ? "Passed" : "Not yet"}
            </span>
          </li>
        );
      })}
    </RowList>
  );
}

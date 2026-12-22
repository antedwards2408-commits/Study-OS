import { LinkButton } from "@/components/ui/button";

export default function ExamNotFound() {
  return (
    <div>
      <h1 className="text-title-1 text-foreground">We can&apos;t find this session</h1>
      <p className="mt-2 text-body text-muted">The link may be old, or the session belongs to another account.</p>
      <LinkButton href="/exam" className="mt-6">
        Go to Exam prep
      </LinkButton>
    </div>
  );
}

import { LinkButton } from "@/components/ui/button";

export default function CourseNotFound() {
  return (
    <div>
      <h1 className="text-title-1 text-foreground">We can&apos;t find this page</h1>
      <p className="mt-2 text-body text-muted">It may have been deleted, or it belongs to another account.</p>
      <LinkButton href="/courses" className="mt-6">
        Go to courses
      </LinkButton>
    </div>
  );
}

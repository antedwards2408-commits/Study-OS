import { LinkButton } from "@/components/ui/button";

export default function SessionNotFound() {
  return (
    <main className="page flex flex-1 flex-col items-center justify-center gap-6 py-24 text-center">
      <div>
        <h1 className="text-title-1 text-foreground">We can&apos;t find this session</h1>
        <p className="mt-2 text-body text-muted">
          The link may be old, or the session belongs to another account.
        </p>
      </div>
      <LinkButton href="/exam">Go to Exam prep</LinkButton>
    </main>
  );
}

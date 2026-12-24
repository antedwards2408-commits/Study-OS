import type { Metadata } from "next";
import { Button, LinkButton } from "@/components/ui/button";

export const metadata: Metadata = { title: "Stop reminder emails - StudyOS", robots: { index: false } };

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { u, t, done } = await searchParams;
  const query = typeof u === "string" && typeof t === "string" ? new URLSearchParams({ u, t }).toString() : null;
  return (
    <main className="page flex min-h-dvh flex-col items-center justify-center gap-6 py-16 text-center">
      <div>
        <h1 className="text-title-1 text-foreground">{done ? "No more reminder emails" : "Stop reminder emails?"}</h1>
        <p className="mt-2 max-w-prose text-body text-muted">
          {done
            ? "You can turn them on again in Settings."
            : query
              ? "You won't get daily study reminders any more. Your account stays as it is."
              : "This link is not complete. You can turn the emails off in Settings."}
        </p>
      </div>
      {!done && query ? (
        <form method="post" action={`/api/unsubscribe?${query}`}>
          <Button type="submit">Stop the emails</Button>
        </form>
      ) : (
        <LinkButton href="/settings">Open Settings</LinkButton>
      )}
    </main>
  );
}

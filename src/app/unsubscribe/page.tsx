import type { Metadata } from "next";
import { Button, LinkButton } from "@/components/ui/button";
import { getT, pageMeta } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { ...(await pageMeta("Stop reminder emails")()), robots: { index: false } };
}

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const t = await getT();
  const { u, t: token, done } = await searchParams;
  const query = typeof u === "string" && typeof token === "string" ? new URLSearchParams({ u, t: token }).toString() : null;
  return (
    <main className="page flex min-h-dvh flex-col items-center justify-center gap-6 py-16 text-center">
      <div>
        <h1 className="text-title-1 text-foreground">{done ? t("No more reminder emails") : t("Stop reminder emails?")}</h1>
        <p className="mt-2 max-w-prose text-body text-muted">
          {done
            ? t("You can turn them on again in Settings.")
            : query
              ? t("You won't get daily study reminders any more. Your account stays as it is.")
              : t("This link is not complete. You can turn the emails off in Settings.")}
        </p>
      </div>
      {!done && query ? (
        <form method="post" action={`/api/unsubscribe?${query}`}>
          <Button type="submit">{t("Stop the emails")}</Button>
        </form>
      ) : (
        <LinkButton href="/settings">{t("Open Settings")}</LinkButton>
      )}
    </main>
  );
}

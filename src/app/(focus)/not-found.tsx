import { LinkButton } from "@/components/ui/button";
import { getT } from "@/lib/i18n/server";

export default async function SessionNotFound() {
  const t = await getT();
  return (
    <main className="page flex flex-1 flex-col items-center justify-center gap-6 py-24 text-center">
      <div>
        <h1 className="text-title-1 text-foreground">{t("We can't find this session")}</h1>
        <p className="mt-2 text-body text-muted">
          {t("The link may be old, or the session belongs to another account.")}
        </p>
      </div>
      <LinkButton href="/start">{t("Go to PassN400")}</LinkButton>
    </main>
  );
}

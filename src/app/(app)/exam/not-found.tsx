import { LinkButton } from "@/components/ui/button";
import { getT } from "@/lib/i18n/server";

export default async function ExamNotFound() {
  const t = await getT();
  return (
    <div>
      <h1 className="text-title-1 text-foreground">{t("We can't find this session")}</h1>
      <p className="mt-2 text-body text-muted">{t("The link may be old, or the session belongs to another account.")}</p>
      <LinkButton href="/start" className="mt-6">
        {t("Go to PassN400")}
      </LinkButton>
    </div>
  );
}

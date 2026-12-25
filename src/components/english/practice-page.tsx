import { TextLink } from "@/components/ui/list";
import { requireFullAccess } from "@/lib/billing/gate";
import { SentencePractice } from "./sentence-practice";
import { getT } from "@/lib/i18n/server";

/** Body of the reading and the writing practice pages. */
export async function EnglishPracticePage({
  kind,
  title,
  intro,
  sentences,
}: {
  kind: "reading" | "writing";
  title: string;
  intro: string;
  sentences: readonly string[];
}) {
  const t = await getT();
  await requireFullAccess();
  return (
    <div className="flex max-w-[720px] flex-col gap-8">
      <div>
        <h1 className="text-title-1 text-foreground">{title}</h1>
        <p className="mt-2 max-w-prose text-body text-muted">{intro}</p>
      </div>
      <SentencePractice kind={kind} sentences={sentences} />
      <TextLink href="/english">{t("All about the English test")}</TextLink>
    </div>
  );
}

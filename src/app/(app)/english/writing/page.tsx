import { EnglishPracticePage } from "@/components/english/practice-page";
import { WRITING } from "@/lib/exam/english-test";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta("Writing practice");

export default async function WritingPracticePage() {
  const t = await getT();
  return (
    <EnglishPracticePage
      kind="writing"
      title={t("Writing practice")}
      intro={t("Listen to each sentence, then write it. On the real test the officer reads it to you.")}
      sentences={WRITING}
    />
  );
}

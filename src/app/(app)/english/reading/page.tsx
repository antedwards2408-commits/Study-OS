import { EnglishPracticePage } from "@/components/english/practice-page";
import { READING } from "@/lib/exam/english-test";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta("Reading practice");

export default async function ReadingPracticePage() {
  const t = await getT();
  return (
    <EnglishPracticePage
      kind="reading"
      title={t("Reading practice")}
      intro={t("Read each question out loud. You don't have to answer it. An accent is fine, and so is skipping a small word.")}
      sentences={READING}
    />
  );
}

import type { Metadata } from "next";
import { connection } from "next/server";
import { QuestionIndex } from "@/components/questions/question-index";
import { CIVICS_2008 } from "@/lib/exam/civics";
import { getT } from "@/lib/i18n/server";
import { siteUrl } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: `${t("All {count} civics questions and answers for the {version} test", { count: CIVICS_2008.bank, version: CIVICS_2008.version })} - PassN400`,
    description: t("Every official USCIS civics question with its answers, free. Listen to each one and practice it."),
    alternates: { canonical: `${siteUrl()}/civics-questions/2008` },
  };
}

export default async function CivicsQuestions2008Page() {
  await connection();
  return <QuestionIndex test={CIVICS_2008} />;
}

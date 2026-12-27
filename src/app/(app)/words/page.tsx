import { PageTop } from "@/components/ui/page-top";
import { WordCards } from "@/components/words/word-cards";
import { readWithFullAccess } from "@/lib/billing/gate";
import { WORD_COUNT, WORD_SOURCES } from "@/lib/exam/words";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta("N-400 words");

export default async function WordsPage() {
  const t = await getT();
  // Before migration 0012 has run nothing is remembered, and the cards still work.
  const {
    data: { data, error },
  } = await readWithFullAccess(
    async (user, supabase) =>
      await supabase.from("word_progress").select("word").eq("user_id", user.id).eq("known", true),
  );
  if (error) console.error("[words] read failed", error.message);

  return (
    <div className="flex flex-col gap-8">
      <PageTop title={t("N-400 words")} picture="form">
        <p className="mt-2 max-w-prose text-body text-muted">
          {t("The officer reads questions from your Form N-400 and can ask what a word means. These {count} words are on the form, in the interview and in the Oath of Allegiance.", { count: WORD_COUNT })}
        </p>
      </PageTop>
      <WordCards initialKnown={(data ?? []).map((row) => row.word)} />
      <div className="max-w-prose text-small text-muted">
        <p>
          {t("The English meanings and examples are from USCIS, word for word:")}
          {t.lang !== "en" && ` ${t("The translations are ours.")}`}
        </p>
        <ul className="mt-2 list-disc space-y-1 ps-5">
          {WORD_SOURCES.map((source) => (
            <li key={source.url}>
              <a href={source.url} target="_blank" rel="noopener noreferrer" lang="en" className="underline underline-offset-4 hover:text-foreground">
                {source.title}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

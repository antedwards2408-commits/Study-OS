import { WordCards } from "@/components/words/word-cards";
import { requireFullAccess } from "@/lib/billing/gate";
import { WORD_COUNT, WORD_SOURCES } from "@/lib/exam/words";
import { getT, pageMeta } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export const generateMetadata = pageMeta("N-400 words");

export default async function WordsPage() {
  const t = await getT();
  const user = await requireFullAccess();
  // Before migration 0012 has run nothing is remembered, and the cards still work.
  const { data, error } = await (await createClient())
    .from("word_progress")
    .select("word")
    .eq("user_id", user.id)
    .eq("known", true);
  if (error) console.error("[words] read failed", error.message);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-title-1 text-foreground">{t("N-400 words")}</h1>
        <p className="mt-2 max-w-prose text-body text-muted">
          {t("The officer reads questions from your Form N-400 and can ask what a word means. These {count} words are on the form, in the interview and in the Oath of Allegiance.", { count: WORD_COUNT })}
        </p>
      </div>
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

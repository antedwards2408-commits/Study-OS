import Link from "next/link";
import { PublicPage, linkClass } from "@/components/public/public-page";
import { LinkButton } from "@/components/ui/button";
import { PageTop } from "@/components/ui/page-top";
import { EnglishNote } from "@/components/i18n/english-note";
import { OwnLanguageRule } from "@/components/exam/own-language-rule";
import { OwnWords } from "@/components/questions/own-words";
import { CIVICS_2008, CIVICS_2025, type CivicsTest } from "@/lib/exam/civics";
import { loadHelp } from "@/lib/exam/help";
import { QUESTION_PDF } from "@/lib/exam/question-pdf";
import { getQuestionPages } from "@/lib/exam/question-pages";
import { getT } from "@/lib/i18n/server";

/** All official questions of one test by topic, each with its own page. */
export async function QuestionIndex({ test }: { test: CivicsTest }) {
  const [t, questions] = await Promise.all([getT(), getQuestionPages(test)]);
  const help = await loadHelp(t.lang);
  const other = test === CIVICS_2025 ? CIVICS_2008 : CIVICS_2025;
  return (
    <PublicPage>
      <PageTop
        title={t("All {count} civics questions and answers for the {version} test", { count: test.bank, version: test.version })}
        picture="tiles"
      >
        <p className="mt-3 max-w-2xl text-body text-muted">
          {t("The official list from USCIS, for {filed}. The officer asks up to {asked} of them, and you pass with {need} right answers.", {
            filed: t(test.filed),
            asked: test.asked,
            need: test.need,
          })}
        </p>
      </PageTop>
      <EnglishNote className="mt-6" />
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <LinkButton href="/try" size="lg">
          {t("Try 5 questions")}
        </LinkButton>
        <Link href={other === CIVICS_2008 ? "/civics-questions/2008" : "/civics-questions"} className={`${linkClass} inline-flex min-h-11 items-center text-body`}>
          {t("See the {version} test instead", { version: other.version })}
        </Link>
        {/* A file, not a page: next/link would try to load it as one. */}
        <a href={QUESTION_PDF[test.version]} target="_blank" className={`${linkClass} inline-flex min-h-11 items-center text-body`}>
          {t("Print all {count} questions (PDF, English)", { count: test.bank })}
        </a>
      </div>

        <div className="mt-12 flex flex-col gap-12">
          {test.topics.map((topic) => {
            const own = questions.filter((q) => q.topicId === topic.id);
            if (own.length === 0) return null;
            return (
              <section key={topic.id} aria-labelledby={topic.slug} className="grid gap-4 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
                <div className="self-start lg:sticky lg:top-24">
                  <h2 id={topic.slug} className="scroll-mt-24 text-title-2 text-foreground">
                    {t(topic.name)}
                  </h2>
                  {topic.domain !== topic.name && <p className="mt-1 text-small text-muted">{t(topic.domain)}</p>}
                </div>
                <ol className="border-b border-border">
                  {own.map((q) => (
                    <li key={q.number} className="border-t border-border">
                      <Link
                        href={`/civics-questions/${q.slug}`}
                        className="press group flex min-h-14 items-baseline gap-4 py-4 text-body text-foreground hover:text-brand-text"
                      >
                        <span className="w-8 shrink-0 text-end font-name text-lg text-ticket-cross lining-nums">{q.number}</span>
                        <span className="min-w-0">
                          <span lang="en" dir="ltr" className="block">
                            {q.stem}
                          </span>
                          <OwnWords help={help} text={q.stem} className="mt-1 text-muted" />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </section>
            );
          })}
        </div>
      <OwnLanguageRule className="mt-12 max-w-[720px]" />
      <p className="mt-12 max-w-prose text-small text-muted">
        {t("The questions and answers are from USCIS, word for word. Answers about people in office can change: check uscis.gov/citizenship/testupdates before your interview.")}
        {t.lang !== "en" && ` ${t("Translations of the 2008 questions are from USCIS where it has them. The others are ours and not official.")}`}
      </p>
    </PublicPage>
  );
}

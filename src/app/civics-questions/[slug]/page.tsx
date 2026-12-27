import { OwnWords } from "@/components/questions/own-words";
import { findNoteHelp, loadHelp, type Help } from "@/lib/exam/help";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { connection } from "next/server";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { HearButton, HearIcon } from "@/components/exam/speech";
import { EnglishNote } from "@/components/i18n/english-note";
import { PublicPage } from "@/components/public/public-page";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Ticket } from "@/components/ui/ticket";
import { FULL_ACCESS } from "@/lib/billing/pricing";
import { CIVICS_2008, topicById } from "@/lib/exam/civics";
import { getQuestionPages, readSlug, type QuestionPage } from "@/lib/exam/question-pages";
import { getT } from "@/lib/i18n/server";
import { siteUrl } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

/** The question an address means, with the whole list around it. Fixes the address if it is off. */
async function find(slug: string) {
  const asked = readSlug(slug);
  if (!asked) notFound();
  const questions = await getQuestionPages(asked.test);
  const index = questions.findIndex((q) => q.number === asked.number);
  if (index === -1) notFound();
  if (questions[index].slug !== slug) permanentRedirect(`/civics-questions/${questions[index].slug}`);
  return { test: asked.test, questions, index, question: questions[index] };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [t, { test, question }] = await Promise.all([getT(), find((await params).slug)]);
  return {
    title: `${question.stem} (${t(test.name)}) - PassN400`,
    description:
      question.accepted.length > 0
        ? t("Official answer: {answer}", { answer: question.accepted.slice(0, 3).join("; ") })
        : t("Question {number} of {count} on the official USCIS list.", { number: question.number, count: test.bank }),
    alternates: { canonical: `${siteUrl()}/civics-questions/${question.slug}` },
  };
}

export default async function CivicsQuestionPage({ params }: Props) {
  await connection();
  const [t, { test, questions, index, question }] = await Promise.all([getT(), find((await params).slug)]);
  const help = await loadHelp(t.lang);
  const ownNote = question.note ? findNoteHelp(help, question.note, t) : null;
  const topic = topicById(question.topicId);
  const list = test === CIVICS_2008 ? "/civics-questions/2008" : "/civics-questions";
  const local = test.local.includes(question.number);
  const senior = test.senior.includes(question.number);

  return (
    <PublicPage>
      <Link href={list} className="press inline-flex min-h-11 items-center gap-1 text-small text-brand-text underline underline-offset-4">
        <ChevronLeft className="h-4 w-4 rtl:rotate-180" strokeWidth={1.5} aria-hidden />
        {t("All {count} questions", { count: test.bank })}
      </Link>
      <div className="mt-6 grid items-start gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:gap-16">
        <article>
          <Ticket number={question.number} className="mb-4" />
          <p className="text-small text-muted">
            {t("Question {number} of {count} on the {version} test", { number: question.number, count: test.bank, version: test.version })}
            {topic && ` · ${t(topic.name)}`}
          </p>
          <h1 lang="en" dir="ltr" className="mt-2 text-title-1 text-balance text-foreground">
            {question.stem}
          </h1>
          <OwnWords help={help} text={question.stem} source className="mt-2 text-title-3 text-foreground" />
          <div className="mt-4">
            <HearButton text={question.stem} />
          </div>

          <Card className="mt-6 sm:p-8">
            <h2 className="text-title-3 text-foreground">
              {question.accepted.length === 1 ? t("Official answer") : t("Official answers")}
            </h2>
            {question.accepted.length > 0 && (
              <>
                {question.accepted.length > 1 && (
                  <p className="mt-1 text-small text-muted">
                    {question.need === 1 ? t("Say any one of these.") : t("Say {count} of these.", { count: question.need })}
                  </p>
                )}
                <ul className="mt-4 divide-y divide-border border-t border-border">
                  {question.accepted.map((answer) => (
                    <li key={answer} className="flex items-start gap-2 py-3 text-reading text-foreground last:pb-0">
                      <span className="min-w-0 flex-1">
                        <span lang="en" dir="ltr" className="block">
                          {answer}
                        </span>
                        <OwnWords help={help} text={answer} className="text-body text-muted" />
                      </span>
                      <HearIcon text={answer.replace(/[()]/g, "")} />
                    </li>
                  ))}
                </ul>
              </>
            )}
            {question.note && (
              <div className="mt-4 text-body wrap-anywhere text-muted">
                <p lang="en" dir="ltr" >
                  {question.note}
                </p>
                {ownNote && <p className="mt-1">{ownNote.text}</p>}
              </div>
            )}
            {local && (
              <p className="mt-4 text-body text-foreground">
                {t("The answer depends on where you live. With full access you pick your state and see your own answers, looked up every day from official lists.")}
              </p>
            )}
          </Card>
          <EnglishNote className="mt-4" />
          {senior && (
            <p className="mt-4 max-w-prose text-small text-muted">
              {t("This question is on the short list for people 65 or older who have been permanent residents for at least 20 years.")}
            </p>
          )}
          <Neighbours help={help} previous={questions[index - 1]} next={questions[index + 1]} />
        </article>

        <aside aria-labelledby="practice-title" className="border-t border-border pt-6 lg:sticky lg:top-24">
          <h2 id="practice-title" className="text-title-2 text-foreground">
            {t("Could you say it to an officer?")}
          </h2>
          <p className="mt-2 text-body text-muted">
            {t("On the test you hear the question and answer from memory. Try five, without an account.")}
          </p>
          <div className="mt-6 flex flex-col items-start gap-3">
            <LinkButton href="/try">{t("Try 5 questions")}</LinkButton>
            <Link href="/pricing" className="inline-flex min-h-11 items-center text-body text-brand-text underline underline-offset-4">
              {t("Everything for ${usd}, paid once", { usd: FULL_ACCESS.usd })}
            </Link>
          </div>
        </aside>
      </div>
    </PublicPage>
  );
}

async function Neighbours({ help, previous, next }: { help: Help | null; previous?: QuestionPage; next?: QuestionPage }) {
  const t = await getT();
  const row = "press group flex min-h-14 items-center gap-3 border-t border-border py-4 text-body text-foreground hover:text-brand-text";
  return (
    <nav aria-label={t("More questions")} className="mt-12 border-b border-border">
      {next && (
        <Link href={`/civics-questions/${next.slug}`} className={row}>
          <span className="flex-1">
            <span className="block text-small text-muted">{t("Next question")}</span>
            <span lang="en" dir="ltr" className="mt-1 block">
              {next.stem}
            </span>
            <OwnWords help={help} text={next.stem} className="mt-1 text-small text-muted" />
          </span>
          <ChevronRight className="nudge h-5 w-5 shrink-0 text-muted rtl:rotate-180" strokeWidth={1.5} aria-hidden />
        </Link>
      )}
      {previous && (
        <Link href={`/civics-questions/${previous.slug}`} className={row}>
          <ChevronLeft className="h-5 w-5 shrink-0 text-muted rtl:rotate-180" strokeWidth={1.5} aria-hidden />
          <span className="flex-1">
            <span className="block text-small text-muted">{t("Previous question")}</span>
            <span lang="en" dir="ltr" className="mt-1 block">
              {previous.stem}
            </span>
            <OwnWords help={help} text={previous.stem} className="mt-1 text-small text-muted" />
          </span>
        </Link>
      )}
    </nav>
  );
}

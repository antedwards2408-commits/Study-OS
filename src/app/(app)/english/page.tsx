import { PageTop } from "@/components/ui/page-top";
import { OwnLanguageRule } from "@/components/exam/own-language-rule";
import { WordMeaning } from "@/components/exam/help-language";
import { HearIcon } from "@/components/exam/speech";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Section } from "@/components/ui/list";
import { requireFullAccess } from "@/lib/billing/gate";
import {
  READING,
  READING_WORDS,
  TRIES,
  WRITING,
  WRITING_WORDS,
  type WordGroup,
} from "@/lib/exam/english-test";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta("Reading and writing");

async function WordList({ groups }: { groups: readonly WordGroup[] }) {
  const t = await getT();
  return (
    <dl className="border-b border-border">
      {groups.map((g) => (
        <div key={g.name} className="grid gap-1 border-t border-border py-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
          <dt className="text-small text-muted">{t(g.name)}</dt>
          <dd className="text-body text-foreground">
            {t.lang === "en" ? (
              g.words.join(", ")
            ) : (
              <ul className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
                {g.words.map((word) => (
                  <li key={word} className="flex items-start gap-1">
                    <span className="min-w-0 flex-1">
                      <span lang="en" className="block">{word}</span>
                      <WordMeaning text={word} />
                    </span>
                    <HearIcon text={word.replace("/", ", ")} />
                  </li>
                ))}
              </ul>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default async function EnglishPage() {
  const t = await getT();
  await requireFullAccess();

  const parts = [
    {
      title: "Reading",
      href: "/english/reading",
      body: "The officer shows you a question and you read it out loud.",
      count: READING.length,
      primary: true,
    },
    {
      title: "Writing",
      href: "/english/writing",
      body: "The officer says a sentence and you write it down.",
      count: WRITING.length,
      primary: false,
    },
  ];

  return (
    <div className="flex flex-col gap-12">
      <PageTop title={t("Reading and writing")} picture="pen">
        <p className="mt-2 max-w-prose text-body text-muted">
          {t.rich("The interview also tests your English. You get {value} tries at reading and {value2} at writing, and need one right in each.", {
            value: <span className="font-mono tabular-nums text-foreground">{TRIES}</span>,
            value2: <span className="font-mono tabular-nums text-foreground">{TRIES}</span>,
          })}
        </p>
      </PageTop>

      <div className="grid gap-6 md:grid-cols-2">
        {parts.map((p) => (
          <Card key={p.href} className="flex flex-col items-start gap-4">
            <div className="flex-1">
              <h2 className="text-title-2 text-foreground">{t(p.title)}</h2>
              <p className="mt-1 text-body text-muted">{t(p.body)}</p>
              <p className="mt-2 text-small text-muted">
                {t.rich("{value} sentences", { value: <span className="font-mono tabular-nums">{p.count}</span> })}
              </p>
            </div>
            <LinkButton href={p.href} variant={p.primary ? "primary" : "secondary"}>
              {t("Practice {value}", { value: t(p.title).toLowerCase() })}
            </LinkButton>
          </Card>
        ))}
      </div>
      <OwnLanguageRule className="max-w-[720px]" />

      <Section title={t("What passes")} className="max-w-[720px]">
        <ul className="list-disc space-y-2 ps-5 text-body text-foreground">
          <li>{t("Reading: say every important word without long stops. An accent is fine.")}</li>
          <li>{t("Writing: the officer understands your sentence. Small mistakes in spelling, capitals or commas are fine.")}</li>
          <li>{t("Writing: don't shorten words. Numbers can be digits or words.")}</li>
          <li>{t("If you fail a part, you get one more try at it 60 to 90 days later.")}</li>
        </ul>
      </Section>

      <Section
        title={t("Official words to read")}
        description={t("Every sentence on the reading test uses only these words.")}
        className="max-w-[720px]"
      >
        <WordList groups={READING_WORDS} />
      </Section>
      <Section
        title={t("Official words to write")}
        description={t("Every sentence on the writing test uses only these words.")}
        className="max-w-[720px]"
      >
        <WordList groups={WRITING_WORDS} />
      </Section>

      <p className="max-w-prose text-small text-muted">
        {t("The word lists and rules are from USCIS. USCIS keeps the exact sentences private. We use questions from the official civics lists to read, and sentences from USCIS study material to write, so some words here are not on the lists.")}
      </p>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Section } from "@/components/ui/list";
import { getAccess } from "@/lib/billing/access";
import { FULL_ACCESS } from "@/lib/billing/pricing";
import {
  FREE_SENTENCES,
  READING,
  READING_WORDS,
  TRIES,
  WRITING,
  WRITING_WORDS,
  type WordGroup,
} from "@/lib/exam/english-test";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";

export const metadata: Metadata = { title: "Reading and writing - StudyOS" };

function WordList({ groups }: { groups: readonly WordGroup[] }) {
  return (
    <dl className="border-b border-border">
      {groups.map((g) => (
        <div key={g.name} className="grid gap-1 border-t border-border py-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
          <dt className="text-small text-muted">{g.name}</dt>
          <dd className="text-body text-foreground">{g.words.join(", ")}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function EnglishPage() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  const { isPaid } = await getAccess(await createClient(), user.id);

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
      <div>
        <h1 className="text-title-1 text-foreground">Reading and writing</h1>
        <p className="mt-2 max-w-prose text-body text-muted">
          The interview also tests your English. You get{" "}
          <span className="font-mono tabular-nums text-foreground">{TRIES}</span> tries at reading and{" "}
          <span className="font-mono tabular-nums text-foreground">{TRIES}</span> at writing, and need one right in each.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {parts.map((p) => (
          <Card key={p.href} className="flex flex-col items-start gap-4">
            <div className="flex-1">
              <h2 className="text-title-2 text-foreground">{p.title}</h2>
              <p className="mt-1 text-body text-muted">{p.body}</p>
              <p className="mt-2 text-small text-muted">
                <span className="font-mono tabular-nums">{isPaid ? p.count : FREE_SENTENCES}</span>{" "}
                {isPaid ? "sentences" : `of ${p.count} sentences on the free plan`}
              </p>
            </div>
            <LinkButton href={p.href} variant={p.primary ? "primary" : "secondary"}>
              Practice {p.title.toLowerCase()}
            </LinkButton>
          </Card>
        ))}
      </div>
      {!isPaid && (
        <p className="-mt-6 text-small text-muted">
          Full access has all of them, ${FULL_ACCESS.usd} once.{" "}
          <Link href="/pricing" className="text-brand-text underline underline-offset-4">
            See what&apos;s included
          </Link>
        </p>
      )}

      <Section title="What passes" className="max-w-[720px]">
        <ul className="list-disc space-y-2 pl-5 text-body text-foreground">
          <li>Reading: say every important word without long stops. An accent is fine.</li>
          <li>Writing: the officer understands your sentence. Small mistakes in spelling, capitals or commas are fine.</li>
          <li>Writing: don&apos;t shorten words. Numbers can be digits or words.</li>
          <li>If you fail a part, you get one more try at it 60 to 90 days later.</li>
        </ul>
      </Section>

      <Section
        title="Official words to read"
        description="Every sentence on the reading test uses only these words."
        className="max-w-[720px]"
      >
        <WordList groups={READING_WORDS} />
      </Section>
      <Section
        title="Official words to write"
        description="Every sentence on the writing test uses only these words."
        className="max-w-[720px]"
      >
        <WordList groups={WRITING_WORDS} />
      </Section>

      <p className="max-w-prose text-small text-muted">
        The word lists and rules are from USCIS. USCIS keeps the exact sentences private. We use questions from the
        official civics lists to read, and sentences from USCIS study material to write, so some words here are not on
        the lists.
      </p>
    </div>
  );
}

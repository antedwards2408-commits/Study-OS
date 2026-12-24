import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BankBuilder } from "@/components/exam/bank/bank-builder";
import { StartSessionButton } from "@/components/exam/start-session-button";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Section } from "@/components/ui/list";
import { ProgressBar } from "@/components/ui/progress-bar";
import { getAccess } from "@/lib/billing/access";
import { getBankCounts } from "@/lib/exam/bank";
import { NCLEX_RN_CATEGORIES, NCLEX_RN_EXAM_ID } from "@/lib/exam/constants";
import { getExamCategories } from "@/lib/exam/queries";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";

export const metadata: Metadata = { title: "Question bank - StudyOS" };

export default async function QuestionBankPage() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  const supabase = await createClient();

  const [fromDb, { counts, hasCareQa }, access] = await Promise.all([
    getExamCategories(supabase, NCLEX_RN_EXAM_ID),
    getBankCounts(supabase, NCLEX_RN_EXAM_ID, user.id),
    getAccess(supabase, user.id),
  ]);
  const categories = (fromDb.length > 0 ? fromDb : NCLEX_RN_CATEGORIES).map(({ id, name }) => ({ id, name }));

  const sum = (rows: typeof counts) => rows.reduce((total, row) => total + row.count, 0);
  const total = sum(counts);
  const answered = sum(counts.filter((c) => c.progress !== "new"));

  return (
    <div className="flex flex-col gap-12">
      <div>
        <h1 className="text-title-1 text-foreground">Question bank</h1>
        <p className="mt-2 max-w-prose text-body text-muted">
          <span className="font-mono tabular-nums text-foreground">{total.toLocaleString("en-US")}</span>{" "}
          {total === 1 ? "question" : "questions"}, and you&apos;ve answered{" "}
          <span className="font-mono tabular-nums text-foreground">{answered.toLocaleString("en-US")}</span>.
          You see the answer after each one.
        </p>
      </div>

      <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Card>
          {access.canAnswer ? (
            <BankBuilder categories={categories} counts={counts} />
          ) : (
            <>
              <h2 className="text-title-2 text-foreground">You&apos;ve used your free questions</h2>
              <p className="mt-2 text-body text-muted">
                The free plan has {access.freeLimit} a month. Get a pass to keep going now, or come back
                next month.
              </p>
              <LinkButton href="/pricing" className="mt-6">
                See passes
              </LinkButton>
            </>
          )}
        </Card>

        <Section title="By category">
          <ul className="border-b border-border">
            {categories.map((category) => {
              const rows = counts.filter((c) => c.categoryId === category.id);
              const size = sum(rows);
              const done = sum(rows.filter((c) => c.progress !== "new"));
              return (
                <li
                  key={category.id}
                  className="flex items-center justify-between gap-4 border-t border-border py-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-body font-medium text-foreground">{category.name}</p>
                    <p className="mt-1 mb-3 text-small text-muted">
                      <span className="font-mono tabular-nums">{done}</span> of{" "}
                      <span className="font-mono tabular-nums">{size}</span> answered
                    </p>
                    <ProgressBar
                      value={size > 0 ? (done / size) * 100 : 0}
                      label={`${category.name}: questions answered`}
                    />
                  </div>
                  {size > 0 && access.canAnswer && (
                    <StartSessionButton mode="practice" bank categoryId={category.id} variant="secondary" size="sm">
                      Practice<span className="sr-only"> {category.name}</span>
                    </StartSessionButton>
                  )}
                </li>
              );
            })}
          </ul>
        </Section>
      </div>

      {hasCareQa && (
        <p className="max-w-prose text-small text-muted">
          Some questions come from Spain&apos;s official nursing specialist exams, not the NCLEX. They were
          checked by AI, not by a nurse, have no explanations, and don&apos;t change your readiness score. Source:{" "}
          <a
            href="https://huggingface.co/datasets/HPAI-BSC/CareQA"
            target="_blank"
            rel="noopener noreferrer"
            className="text-brand-text underline underline-offset-4"
          >
            CareQA
          </a>
          , Barcelona Supercomputing Center,{" "}
          <a
            href="https://www.apache.org/licenses/LICENSE-2.0"
            target="_blank"
            rel="noopener noreferrer"
            className="text-brand-text underline underline-offset-4"
          >
            Apache License 2.0
          </a>
          . Translated and adapted.
        </p>
      )}
    </div>
  );
}

import { PageTop } from "@/components/ui/page-top";
import { BankBuilder } from "@/components/exam/bank/bank-builder";
import { StartSessionButton } from "@/components/exam/start-session-button";
import { Card } from "@/components/ui/card";
import { Section } from "@/components/ui/list";
import { ProgressBar } from "@/components/ui/progress-bar";
import { readWithFullAccess } from "@/lib/billing/gate";
import { getBankCounts, loadLatestResults } from "@/lib/exam/bank";
import { questionsOf } from "@/lib/exam/live-questions";
import { getActiveTest } from "@/lib/exam/queries";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta("Question bank");

export default async function QuestionBankPage() {
  const t = await getT();
  const {
    data: [test, results],
  } = await readWithFullAccess((user, supabase) =>
    Promise.all([getActiveTest(supabase, user.id), loadLatestResults(supabase, user.id)]),
  );
  const counts = getBankCounts(await questionsOf(test), test, results);
  const categories = test.topics;

  const sum = (rows: typeof counts) => rows.reduce((total, row) => total + row.count, 0);
  const total = sum(counts);
  const answered = sum(counts.filter((c) => c.progress !== "new"));

  return (
    <div className="flex flex-col gap-12">
      <PageTop title={t("Question bank")} picture="tiles">
        <p className="mt-2 max-w-prose text-body text-muted">
          {t.rich("{total} official questions from the {name}, and you've answered {answered}. You see the answer after each one.", {
            total: <span className="font-mono tabular-nums text-foreground">{total.toLocaleString(t.locale)}</span>,
            name: t(test.name),
            answered: <span className="font-mono tabular-nums text-foreground">{answered.toLocaleString(t.locale)}</span>,
          })}
        </p>
      </PageTop>

      <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Card>
          <BankBuilder categories={categories} counts={counts} />
        </Card>

        <Section title={t("By topic")}>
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
                    <p className="text-body font-medium text-foreground">{t(category.name)}</p>
                    <p className="mt-1 mb-3 text-small text-muted">
                      {t.rich("{domain}, {value} of {value2} answered", {
                        domain: t(category.domain),
                        value: <span className="font-mono tabular-nums">{done}</span>,
                        value2: <span className="font-mono tabular-nums">{size}</span>,
                      })}
                    </p>
                    <ProgressBar
                      value={size > 0 ? (done / size) * 100 : 0}
                      label={t("{name}: questions answered", { name: t(category.name) })}
                    />
                  </div>
                  {size > 0 && (
                    <StartSessionButton mode="practice" categoryId={category.id} variant="secondary" size="sm">
                      {t.rich("Practice{value}", { value: <span className="sr-only"> {t(category.name)}</span> })}
                    </StartSessionButton>
                  )}
                </li>
              );
            })}
          </ul>
        </Section>
      </div>

      <p className="max-w-prose text-small text-muted">
        {t.rich("Questions and answers are published by U.S. Citizenship and Immigration Services (USCIS). You can also read them for free on {link}. PassN400 is not affiliated with USCIS.", {
          link: <a
          href="https://www.uscis.gov/citizenship/find-study-materials-and-resources/study-for-the-test"
          target="_blank"
          rel="noopener noreferrer"
          className="text-brand-text underline underline-offset-4"
        >
          {t("uscis.gov")}
        </a>,
        })}
      </p>
    </div>
  );
}

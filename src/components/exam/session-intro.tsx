import type { ComponentProps, ReactNode } from "react";
import { PageTop } from "@/components/ui/page-top";
import { getT } from "@/lib/i18n/server";

/** Page before a diagnostic: what it is, the rules, one start button. */
export async function SessionIntro({
  title,
  picture = "tiles",
  lead,
  facts,
  notice,
  actions,
}: {
  title: string;
  picture?: ComponentProps<typeof PageTop>["picture"];
  lead: string;
  facts: { term: string; detail: string }[];
  /** Something the learner should know before starting, e.g. a plan limit. */
  notice?: ReactNode;
  actions: ReactNode;
}) {
  const t = await getT();
  return (
    <div className="max-w-[720px]">
      <PageTop title={t(title)} picture={picture}>
        <p className="mt-2 text-body text-muted">{t(lead)}</p>
      </PageTop>

      <dl className="mt-8 border-b border-border">
        {facts.map(({ term, detail }) => (
          <div
            key={term}
            className="grid gap-1 border-t border-border py-4 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-6"
          >
            <dt className="text-body font-medium text-foreground">{t(term)}</dt>
            <dd className="text-body text-muted">{t(detail)}</dd>
          </div>
        ))}
      </dl>

      {notice && (
        <div className="mt-6 flex flex-col gap-2 rounded-2xl bg-warning-soft p-4 text-body text-foreground">
          {notice}
        </div>
      )}

      <div className="mt-8 flex flex-wrap items-start gap-3">{actions}</div>
    </div>
  );
}

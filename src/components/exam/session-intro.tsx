import type { ReactNode } from "react";
import { getT } from "@/lib/i18n/server";

/** Page before a diagnostic: what it is, the rules, one start button. */
export async function SessionIntro({
  title,
  lead,
  facts,
  notice,
  actions,
}: {
  title: string;
  lead: string;
  facts: { term: string; detail: string }[];
  /** Something the learner should know before starting, e.g. a plan limit. */
  notice?: ReactNode;
  actions: ReactNode;
}) {
  const t = await getT();
  return (
    <div className="max-w-[720px]">
      <h1 className="text-title-1 text-foreground">{t(title)}</h1>
      <p className="mt-2 text-body text-muted">{t(lead)}</p>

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

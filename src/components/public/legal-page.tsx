import type { ReactNode } from "react";
import { getT } from "@/lib/i18n/server";
import { PageTop } from "@/components/ui/page-top";
import { PublicPage } from "./public-page";

/** Change this when the text of a legal page changes. */
const UPDATED = "2026-12-25";

export interface LegalSection {
  title: string;
  /** Paragraphs, or a list when `list` is set. */
  text: ReactNode[];
  list?: boolean;
}

/** Privacy, terms and refunds: a short answer first, then titled sections. */
export async function LegalPage({
  title,
  summary,
  sections,
}: {
  title: string;
  summary: ReactNode;
  sections: LegalSection[];
}) {
  const t = await getT();
  return (
    <PublicPage>
      <PageTop title={title} picture="form">
        <p className="mt-2 text-small text-muted">
          {t("Last changed: {date}", {
            date: new Date(`${UPDATED}T00:00:00Z`).toLocaleDateString(t.locale, { dateStyle: "long", timeZone: "UTC" }),
          })}
        </p>
      </PageTop>
      <div className="mt-10 max-w-prose">
        <p className="text-reading text-foreground">{summary}</p>
        {sections.map((section) => (
          <section key={section.title} className="mt-10 border-t border-border pt-6">
            <h2 className="text-title-3 text-foreground">{section.title}</h2>
            {section.list ? (
              <ul className="mt-3 list-disc space-y-2 ps-5 text-body text-foreground">
                {section.text.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            ) : (
              section.text.map((paragraph, i) => (
                <p key={i} className="mt-3 text-body text-foreground">
                  {paragraph}
                </p>
              ))
            )}
          </section>
        ))}
      </div>
    </PublicPage>
  );
}

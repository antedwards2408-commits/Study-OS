"use client";

import { useT } from "@/components/i18n/lang-provider";
import { SOURCES, type SourceId } from "@/lib/guide";

/** The USCIS pages a list is from, each once. Their names stay in English. */
export function Sources({ of }: { of: readonly { source: SourceId }[] }) {
  const t = useT();
  return (
    <div className="mt-4 text-small text-muted">
      <p>{t("From USCIS:")}</p>
      <ul>
        {[...new Set(of.map((item) => item.source))].map((id) => (
          <li key={id}>
            <a
              href={SOURCES[id].url}
              target="_blank"
              rel="noopener noreferrer"
              lang="en"
              className="inline-flex min-h-6 items-center underline underline-offset-4 hover:text-foreground"
            >
              {SOURCES[id].page}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

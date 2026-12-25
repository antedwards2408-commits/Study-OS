"use client";

import { useState, useTransition } from "react";
import { ChevronDown } from "lucide-react";
import { saveTestVersion } from "@/app/(app)/exam/actions";
import { VersionOptions } from "@/components/exam/version-options";
import type { CivicsVersion } from "@/lib/exam/civics";
import { useT } from "@/components/i18n/lang-provider";

/**
 * Switches between the 2025 and the 2008 test; the page then lists that test. Open until it is
 * answered once, and it stays open after a choice so the choice can be seen.
 */
export function TestVersion({ value }: { value: CivicsVersion | null }) {
  const t = useT();
  const [open, setOpen] = useState(value === null);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    <details
      className="group mt-4 max-w-[720px]"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 text-small text-brand-text [&::-webkit-details-marker]:hidden">
        {t("Change test version")}
        <ChevronDown
          className="h-4 w-4 transition-transform duration-(--dur-fast) group-open:rotate-180 motion-reduce:transition-none"
          strokeWidth={1.5}
          aria-hidden
        />
      </summary>
      <fieldset aria-busy={pending} className="pt-2 pb-4">
        <VersionOptions
          value={value ?? ""}
          wide
          onPick={(version) =>
            start(async () => {
              const { ok } = await saveTestVersion(version).catch(() => ({ ok: false }));
              setFailed(!ok);
            })
          }
        />
        {failed && (
          <p role="alert" className="mt-2 text-small text-danger">
            {t("That didn't save. Try again.")}
          </p>
        )}
      </fieldset>
    </details>
  );
}

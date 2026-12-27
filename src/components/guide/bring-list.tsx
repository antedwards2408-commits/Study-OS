"use client";

import { useT } from "@/components/i18n/lang-provider";
import { BRING, BRING_IF, type BringItem } from "@/lib/guide";
import { usePacked } from "./packed-store";
import { Sources } from "./sources";

/** What to bring, to tick off. The ticks stay in this browser; without an account, until the page closes. */
export function BringList({ userId }: { userId: string | null }) {
  const t = useT();
  const [packed, toggle] = usePacked(userId);

  const row = (item: BringItem & { when?: string }) => (
    <li key={item.id} className="flex items-start gap-4 py-4">
      <input
        id={`bring-${item.id}`}
        type="checkbox"
        checked={packed.has(item.id)}
        onChange={() => toggle(item.id)}
        className="mt-0.5 h-6 w-6 shrink-0 cursor-pointer accent-brand"
      />
      <div className="min-w-0">
        <label htmlFor={`bring-${item.id}`} className="cursor-pointer text-body font-medium text-foreground">
          {item.when && <span className="block text-small font-normal text-muted">{t(item.when)}</span>}
          {t(item.name)}
        </label>
        {item.detail && <p className="mt-1 text-body text-muted">{t(item.detail)}</p>}
      </div>
    </li>
  );

  return (
    <>
      <ul className="divide-y divide-border border-y border-border">{BRING.map(row)}</ul>
      <h3 className="mt-8 text-title-3 text-foreground">{t("Only if it applies to you")}</h3>
      <ul className="mt-4 divide-y divide-border border-y border-border">{BRING_IF.map(row)}</ul>
      <Sources of={[...BRING, ...BRING_IF]} />
    </>
  );
}

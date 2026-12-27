import { ChevronDown } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n/translate";

export interface FaqItem {
  q: string;
  a: string | Parameters<T>;
}

/** Questions as a divided list of native disclosures. */
export async function FaqList({ items }: { items: FaqItem[] }) {
  const t = await getT();
  return (
    <div className="border-t-2 border-foreground">
      {items.map((item) => (
        <details key={item.q} className="disclosure group border-b border-border">
          <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-4 text-title-3 md:text-xl text-foreground [&::-webkit-details-marker]:hidden">
            {t(item.q)}
            <ChevronDown
              className="h-5 w-5 shrink-0 nudge-down text-muted transition-[rotate,translate,color] duration-(--dur-sheet) ease-out group-open:rotate-180 group-hover:text-foreground motion-reduce:transition-none"
              strokeWidth={1.5}
              aria-hidden
            />
          </summary>
          <p className="max-w-prose pb-6 text-body text-muted">{typeof item.a === "string" ? t(item.a) : t(...item.a)}</p>
        </details>
      ))}
    </div>
  );
}

import { ChevronDown } from "lucide-react";

export interface FaqItem {
  q: string;
  a: string;
}

/** Questions as a divided list of native disclosures. */
export function FaqList({ items }: { items: FaqItem[] }) {
  return (
    <div className="border-b border-border">
      {items.map((item) => (
        <details key={item.q} className="disclosure group border-t border-border">
          <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-4 text-title-3 text-foreground [&::-webkit-details-marker]:hidden">
            {item.q}
            <ChevronDown
              className="h-5 w-5 shrink-0 nudge-down text-muted transition-[rotate,translate,color] duration-(--dur-sheet) ease-out group-open:rotate-180 group-hover:text-foreground motion-reduce:transition-none"
              strokeWidth={1.5}
              aria-hidden
            />
          </summary>
          <p className="max-w-prose pb-6 text-body text-muted">{item.a}</p>
        </details>
      ))}
    </div>
  );
}

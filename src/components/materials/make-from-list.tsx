import type { ReactNode } from "react";
import { RowList } from "@/components/ui/list";
import { MaterialStatusBadge } from "@/components/materials/status-badge";
import type { MaterialStatus } from "@/types/database";

/** Materials with the actions that turn each one into flashcards or a quiz. */
export function MakeFromList({
  rows,
}: {
  rows: { id: string; title: string; status: MaterialStatus; meta?: string; actions: ReactNode }[];
}) {
  return (
    <RowList>
      {rows.map((row) => (
        <li key={row.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <div className="min-w-0">
            <p className="line-clamp-2 text-body font-medium wrap-anywhere text-foreground">{row.title}</p>
            {row.meta && <p className="mt-1 text-small text-muted">{row.meta}</p>}
          </div>
          <div className="flex shrink-0 flex-wrap items-start gap-2">
            {row.status === "ready" ? row.actions : <MaterialStatusBadge status={row.status} />}
          </div>
        </li>
      ))}
    </RowList>
  );
}

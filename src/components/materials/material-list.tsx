import { RowLink, RowList } from "@/components/ui/list";
import { MaterialStatusBadge } from "@/components/materials/status-badge";
import { timeAgo } from "@/lib/time";
import type { MaterialStatus, MaterialType } from "@/types/database";

export interface MaterialRow {
  id: string;
  course_id: string;
  title: string;
  type: MaterialType;
  status: MaterialStatus;
  error_message?: string | null;
  created_at: string;
}

/** Materials, each opening its text. A badge appears only while one can't be used yet. */
export function MaterialList({
  materials,
  courseNames,
}: {
  materials: MaterialRow[];
  /** Pass when the list mixes courses, to show each one's course. */
  courseNames?: Map<string, string>;
}) {
  return (
    <RowList>
      {materials.map((m) => (
        <RowLink
          key={m.id}
          href={`/courses/${m.course_id}/materials/${m.id}`}
          title={m.title}
          meta={
            <>
              {[courseNames?.get(m.course_id), m.type === "pdf" ? "PDF" : "Notes", `added ${timeAgo(m.created_at)}`]
                .filter(Boolean)
                .join(", ")}
              {m.status === "error" && m.error_message && (
                <span className="mt-1 block text-danger">{m.error_message}</span>
              )}
            </>
          }
          trailing={m.status !== "ready" && <MaterialStatusBadge status={m.status} />}
        />
      ))}
    </RowList>
  );
}

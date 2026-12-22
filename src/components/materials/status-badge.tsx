import { Badge } from "@/components/ui/badge";
import type { MaterialStatus } from "@/types/database";

const CONFIG: Record<MaterialStatus, { tone: "neutral" | "brand" | "success" | "danger"; label: string }> = {
  pending: { tone: "neutral", label: "Waiting" },
  processing: { tone: "brand", label: "Processing" },
  ready: { tone: "success", label: "Ready" },
  error: { tone: "danger", label: "Failed" },
};

export function MaterialStatusBadge({ status }: { status: MaterialStatus }) {
  const { tone, label } = CONFIG[status];
  return <Badge tone={tone}>{label}</Badge>;
}

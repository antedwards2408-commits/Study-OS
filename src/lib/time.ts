import type { T } from "@/lib/i18n/translate";

/** Short relative time, e.g. "3d ago", or the date once it is over a month old. */
export function timeAgo(iso: string | null | undefined, t: T): string {
  if (!iso) return "";
  const date = new Date(iso);
  const minutes = Math.floor(Math.max(0, Date.now() - date.getTime()) / 60_000);

  if (minutes < 1) return t("just now");
  if (minutes < 60) return t("{n}m ago", { n: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("{n}h ago", { n: hours });
  const days = Math.floor(hours / 24);
  if (days < 7) return t("{n}d ago", { n: days });
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return t("{n}w ago", { n: weeks });

  return date.toLocaleDateString(t.locale, {
    month: "short",
    day: "numeric",
    year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
}

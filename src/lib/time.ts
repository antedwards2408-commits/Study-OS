const DAY_MS = 24 * 60 * 60 * 1000;

/** Short relative time, e.g. "3d ago", or the date once it is over a month old. */
export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  const minutes = Math.floor(Math.max(0, Date.now() - date.getTime()) / 60_000);

  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
}

/** ISO timestamp for exactly 7 days ago. */
export function sevenDaysAgoIso(): string {
  return new Date(Date.now() - 7 * DAY_MS).toISOString();
}

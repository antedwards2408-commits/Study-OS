/** Shared look of text inputs and selects. 16px text stops iOS zooming on focus. */
export const inputClass =
  "h-12 w-full scroll-mt-24 rounded-xl border bg-surface px-4 text-body text-foreground placeholder:text-muted transition-colors duration-(--dur-fast)";

/** Border colour for `inputClass`, by validity. */
export function inputBorder(invalid: boolean): string {
  return invalid ? "border-danger" : "border-border-control hover:border-muted";
}

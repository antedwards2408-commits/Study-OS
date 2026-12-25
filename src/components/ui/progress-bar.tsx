import { cn } from "@/lib/utils";

const fillClasses = {
  danger: "bg-danger",
  warning: "bg-warning",
  success: "bg-success",
  brand: "bg-brand",
};

export function ProgressBar({
  value,
  tone = "brand",
  className,
  label,
}: {
  value: number;
  tone?: keyof typeof fillClasses;
  className?: string;
  /** Accessible name; set it when no visible text labels the bar. */
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      className={cn("h-1 w-full rounded-full bg-fill-strong overflow-hidden", className)}
      role="progressbar"
      aria-label={label}
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn("h-full w-full origin-left rtl:origin-right rounded-full transition-transform duration-500 ease-out motion-reduce:transition-none", fillClasses[tone])}
        style={{ transform: `scaleX(${clamped / 100})` }}
      />
    </div>
  );
}

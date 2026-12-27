import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const variantClasses: Record<Variant, string> = {
  primary: "btn bg-brand text-on-brand hover:bg-brand-hover",
  secondary: "btn bg-fill text-foreground hover:bg-fill-strong",
  ghost: "text-foreground hover:bg-fill",
  danger: "bg-danger-soft text-danger hover:bg-danger/15",
};

const sizeClasses: Record<Size, string> = {
  // 36px high, with the tap area stretched to 44px on touch screens.
  sm: "relative min-h-9 px-2 min-[22.5rem]:px-3 sm:px-4 py-1.5 text-small whitespace-nowrap gap-1.5 pointer-coarse:after:absolute pointer-coarse:after:-inset-y-1 pointer-coarse:after:inset-x-0",
  md: "min-h-11 px-5 py-2 text-body gap-2",
  lg: "min-h-13 px-7 py-3 text-body gap-2",
};

const base =
  "press inline-flex items-center justify-center rounded-md font-semibold disabled:opacity-50 disabled:pointer-events-none aria-disabled:opacity-50";

interface CommonProps {
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: CommonProps & ComponentProps<"button">) {
  return (
    <button
      className={cn(base, variantClasses[variant], sizeClasses[size], className)}
      {...props}
    >
      {children}
    </button>
  );
}

export function LinkButton({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
}: CommonProps & { href: string }) {
  return (
    <Link
      href={href}
      className={cn(base, variantClasses[variant], sizeClasses[size], className)}
    >
      {children}
    </Link>
  );
}

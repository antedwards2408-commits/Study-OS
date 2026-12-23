import Link from "next/link";
import { useId, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Titled group on the canvas: heading, one supporting line, content. */
export function Section({
  title,
  description,
  action,
  className,
  children,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("min-w-0", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h2 id={id} className="text-title-2 text-foreground">
            {title}
          </h2>
          {description && <p className="mt-1 text-body text-muted">{description}</p>}
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Hairline-divided list. */
export function RowList({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={cn("divide-y divide-border border-y border-border", className)}>{children}</ul>;
}

/** One row that opens a page. */
export function RowLink({
  href,
  title,
  meta,
  trailing,
}: {
  href: string;
  title: string;
  meta?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <li>
      <Link href={href} className="press group flex min-h-14 items-center justify-between gap-4 py-3">
        <span className="min-w-0">
          <span className="line-clamp-2 text-body font-medium wrap-anywhere text-foreground group-hover:text-brand-text">
            {title}
          </span>
          {meta && <span className="mt-1 block text-small wrap-anywhere text-muted">{meta}</span>}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {trailing}
          <ChevronRight className="nudge h-5 w-5 text-muted" strokeWidth={1.5} aria-hidden />
        </span>
      </Link>
    </li>
  );
}

/** Muted line for a group that has nothing in it yet. */
export function EmptyLine({ children }: { children: ReactNode }) {
  return <p className="border-t border-border pt-4 text-body text-muted">{children}</p>;
}

/** Counts as a divided term/value list. */
export function FactList({ facts }: { facts: { term: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-border border-y border-border">
      {facts.map(({ term, value }) => (
        <div key={term} className="flex min-h-12 items-center justify-between gap-4 py-3">
          <dt className="text-body text-muted">{term}</dt>
          <dd className="font-mono text-body tabular-nums text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Standalone link under a list. */
export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="mt-2 inline-flex min-h-11 items-center text-body text-brand-text underline-offset-4 hover:underline"
    >
      {children}
    </Link>
  );
}

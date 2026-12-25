import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";

/** Page for signing in or up: brand bar, one narrow column, nothing else to click. */
export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <BrandBar />
      <main className="enter mx-auto w-full max-w-[416px] flex-1 px-4 pt-8 pb-16 md:pt-24"
        style={{ "--rise": "8px" } as CSSProperties}
      >
        <h1 className="text-title-1 text-foreground">{title}</h1>
        <p className="mt-2 text-body wrap-anywhere text-muted">{description}</p>
        {children && <div className="mt-8">{children}</div>}
        {footer && <p className="mt-6 text-body text-muted">{footer}</p>}
      </main>
    </div>
  );
}

/** Link inside the footer sentence. */
export function AuthLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-brand-text underline underline-offset-4">
      {children}
    </Link>
  );
}

/** The StudyOS name alone, for pages where site navigation would distract. */
export function BrandBar() {
  return (
    <header className="page flex h-14 items-center">
      <Link
        href="/"
        aria-label="StudyOS home"
        className="flex min-h-11 items-center text-title-3 text-foreground"
      >
        StudyOS
      </Link>
    </header>
  );
}

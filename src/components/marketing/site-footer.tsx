import Link from "next/link";
import { GraduationCap } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 md:flex-row md:items-center md:justify-between md:px-8">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand text-white">
            <GraduationCap className="h-4 w-4" aria-hidden />
          </div>
          <span className="text-sm font-semibold tracking-tight text-foreground">StudyOS</span>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted">
          <Link href="/pricing" className="transition-colors hover:text-foreground">
            Pricing
          </Link>
          <Link href="/#faq" className="transition-colors hover:text-foreground">
            FAQ
          </Link>
          <Link href="/sign-in" className="transition-colors hover:text-foreground">
            Sign in
          </Link>
          <Link href="/sign-up" className="transition-colors hover:text-foreground">
            Sign up
          </Link>
        </nav>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto max-w-6xl space-y-2 px-4 py-6 text-xs leading-relaxed text-muted md:px-8">
          <p>
            NCLEX&reg; and NCLEX-RN&reg; are registered trademarks of the
            National Council of State Boards of Nursing, Inc. (NCSBN). StudyOS
            is not affiliated with or endorsed by NCSBN.
          </p>
          <p>&copy; {new Date().getFullYear()} StudyOS. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}

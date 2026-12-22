import Link from "next/link";
import { LinkButton } from "@/components/ui/button";

const NAV = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#item-types", label: "Question types" },
  { href: "/pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
];

const linkClass =
  "press inline-flex min-h-11 items-center rounded-full px-3 text-small text-muted hover:text-foreground";

export function SiteHeader() {
  return (
    <header className="bar sticky top-0 z-40 border-b border-border">
      <div className="page flex h-14 items-center justify-between gap-4">
        <Link
          href="/"
          aria-label="StudyOS home"
          className="flex min-h-11 items-center text-title-3 text-foreground"
        >
          StudyOS
        </Link>

        <nav aria-label="Main" className="hidden items-center md:flex">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className={linkClass}>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1">
          <Link href="/sign-in" className={linkClass}>
            Sign in
          </Link>
          {/* Secondary: each page keeps its own single filled button. */}
          <LinkButton href="/sign-up" variant="secondary" size="sm">
            Start free
          </LinkButton>
        </div>
      </div>
    </header>
  );
}

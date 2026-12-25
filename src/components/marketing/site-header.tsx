import Link from "next/link";
import { LinkButton } from "@/components/ui/button";
import { NavLinks } from "./nav-links";

const NAV = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#practice-tests", label: "Practice tests" },
  { href: "/pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
];

const linkClass =
  "press inline-flex min-h-11 items-center rounded-full px-3 text-body font-medium text-foreground";

/** `signedIn` is left out on pages that are the same for everyone. */
export function SiteHeader({ signedIn = false }: { signedIn?: boolean }) {
  return (
    <header className="bar site-bar sticky top-0 z-40 border-b border-border">
      <div className="page flex h-14 items-center justify-between gap-4">
        <Link
          href="/"
          aria-label="StudyOS home"
          className="flex min-h-11 items-center text-title-3 text-foreground"
        >
          StudyOS
        </Link>

        <NavLinks items={NAV} linkClass={linkClass} />

        <div className="flex items-center gap-2">
          {signedIn ? (
            <LinkButton href="/start" variant="secondary" size="sm">
              Open StudyOS
            </LinkButton>
          ) : (
            <>
              <LinkButton href="/sign-in" variant="secondary" size="sm">
                Sign in
              </LinkButton>
              <LinkButton href="/sign-up" size="sm">
                Start free
              </LinkButton>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

import Link from "next/link";

const LINKS = [
  { href: "/pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
  { href: "/sign-in", label: "Sign in" },
  { href: "/sign-up", label: "Sign up" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="page py-8">
        <nav aria-label="Footer" className="-mx-3 flex flex-wrap items-center">
          {LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="press inline-flex min-h-11 items-center px-3 text-small text-muted hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-6 max-w-prose space-y-2 text-caption font-normal text-muted">
          <p>
            NCLEX&reg; and NCLEX-RN&reg; are registered trademarks of the National Council of State
            Boards of Nursing, Inc. (NCSBN). StudyOS is not affiliated with or endorsed by NCSBN.
          </p>
          <p>&copy; {new Date().getFullYear()} StudyOS. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}

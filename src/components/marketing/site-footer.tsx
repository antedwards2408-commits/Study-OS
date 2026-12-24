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
            StudyOS is an independent study tool. It is not affiliated with or endorsed by U.S.
            Citizenship and Immigration Services (USCIS) or any government agency, and it does not
            give legal advice. USCIS publishes the civics questions for free at{" "}
            <a
              href="https://www.uscis.gov/citizenship"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4 hover:text-foreground"
            >
              uscis.gov/citizenship
            </a>
            .
          </p>
          <p>&copy; {new Date().getFullYear()} StudyOS. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}

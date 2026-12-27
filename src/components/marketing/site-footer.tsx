"use client";

import Link from "next/link";
import { useT } from "@/components/i18n/lang-provider";

const LINKS = [
  { href: "/pricing", label: "Pricing" },
  { href: "/groups", label: "For groups" },
  { href: "/civics-questions", label: "All civics questions" },
  { href: "/guide", label: "Interview day guide" },
  { href: "/#faq", label: "FAQ" },
  { href: "/contact", label: "Contact" },
  { href: "/refunds", label: "Refunds" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/sign-in", label: "Sign in" },
  { href: "/sign-up", label: "Sign up" },
];

export function SiteFooter() {
  const t = useT();
  return (
    <footer className="border-t border-border">
      <div className="page py-8">
        <nav aria-label={t("Footer")} className="-mx-3 flex flex-wrap items-center">
          {LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="press inline-flex min-h-11 items-center px-3 text-small text-muted hover:text-foreground"
            >
              {t(item.label)}
            </Link>
          ))}
        </nav>
        <div className="mt-6 max-w-prose space-y-2 text-caption font-normal text-muted">
          <p>
            {t.rich("PassN400 is an independent study tool. It is not affiliated with or endorsed by U.S. Citizenship and Immigration Services (USCIS) or any government agency, and it does not give legal advice. USCIS publishes the civics questions for free at {link}.", {
              link: <a
              href="https://www.uscis.gov/citizenship"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4 hover:text-foreground"
            >
              {t("uscis.gov/citizenship")}
            </a>,
            })}
          </p>
          {t.lang !== "en" && <p>{t("If a translation is unclear, the English version counts.")}</p>}
          <p>{t("© {value} PassN400. All rights reserved.", { value: new Date().getFullYear() })}</p>
        </div>
      </div>
    </footer>
  );
}

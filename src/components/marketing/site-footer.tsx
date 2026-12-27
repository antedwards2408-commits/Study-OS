"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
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
  { href: "/sign-in", label: "Log in" },
  { href: "/sign-up", label: "Sign up" },
];

/** `wide` lines it up with the landing page. */
export function SiteFooter({ wide = false }: { wide?: boolean }) {
  const t = useT();
  return (
    <footer className="wood bg-ink">
      <div className={cn("page grid gap-x-16 gap-y-8 py-12 md:py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]", wide && "max-w-[1400px]")}>
        <p className="font-name text-4xl tracking-tight lining-nums">{t("PassN400")}</p>
        <div>
          <nav aria-label={t("Footer")} className="-mx-3 -mt-2 flex flex-wrap items-center">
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
          <div className="mt-6 max-w-prose space-y-2 text-small text-muted">
            <p>
              {t.rich("PassN400 is an independent study tool. It is not affiliated with or endorsed by U.S. Citizenship and Immigration Services (USCIS) or any government agency, and it does not give legal advice. USCIS publishes the civics questions for free at {link}.", {
                link: (
                  <a
                    href="https://www.uscis.gov/citizenship"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-4 hover:text-foreground"
                  >
                    {t("uscis.gov/citizenship")}
                  </a>
                ),
              })}
            </p>
            {t.lang !== "en" && <p>{t("If a translation is unclear, the English version counts.")}</p>}
            <p>{t("© {value} PassN400. All rights reserved.", { value: new Date().getFullYear() })}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}

"use client";

import Link from "next/link";
import { LinkButton } from "@/components/ui/button";
import { FreeDaysBanner } from "./free-days-banner";
import { NavLinks } from "./nav-links";
import { useT } from "@/components/i18n/lang-provider";
import { LanguageMenu } from "@/components/i18n/language-menu";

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
  const t = useT();
  return (
    <>
      <FreeDaysBanner signedIn={signedIn} />
      {/* Below 1024px the bar has no room for a third button, so it gets the line above it. */}
      <div className="lg:hidden">
        <LanguageMenu long />
      </div>
      <header className="bar site-bar sticky top-0 z-40 border-b border-border">
        <div className="page flex h-14 items-center justify-between gap-4">
          <Link
            href="/"
            aria-label={t("PassN400 home")}
            className="flex min-h-11 items-center text-title-3 text-foreground"
          >
            {t("PassN400")}
          </Link>

          <NavLinks items={NAV} linkClass={linkClass} />

          <div className="flex items-center gap-2">
            <div className="hidden lg:contents">
              <LanguageMenu />
            </div>
            {signedIn ? (
              <LinkButton href="/start" variant="secondary" size="sm">
                {t("Open PassN400")}
              </LinkButton>
            ) : (
              <>
                <LinkButton href="/sign-in" variant="secondary" size="sm">
                  {t("Sign in")}
                </LinkButton>
                <LinkButton href="/sign-up" size="sm">
                  {t("Start free")}
                </LinkButton>
              </>
            )}
          </div>
        </div>
      </header>
    </>
  );
}

"use client";

import Link from "next/link";
import { useT } from "@/components/i18n/lang-provider";
import { LanguageMenu } from "@/components/i18n/language-menu";
import { LinkButton } from "@/components/ui/button";
import { FreeDaysBanner } from "./free-days-banner";
import { NavLinks } from "./nav-links";

const NAV = [
  { href: "/#interview", label: "The interview" },
  { href: "/#languages", label: "Languages" },
  { href: "/pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
];

/** `signedIn` is left out on pages that are the same for everyone. */
export function SiteHeader({ signedIn = false }: { signedIn?: boolean }) {
  const t = useT();
  return (
    <>
      <FreeDaysBanner signedIn={signedIn} />
      {/* Below 1024px the bar has no room for a third button, so it gets the line above it. */}
      <div className="wood border-b border-border lg:hidden">
        <LanguageMenu long />
      </div>
      <header className="wood sticky top-0 z-40">
        <div className="page flex h-15 items-center justify-between gap-2 sm:gap-4">
          <Link
            href="/"
            aria-label={t("PassN400 home")}
            className="flex min-h-11 items-center font-name text-lg tracking-tight text-brand-text lining-nums min-[22.5rem]:text-xl min-[24rem]:text-2xl"
          >
            {t("PassN400")}
          </Link>
          <NavLinks items={NAV} />
          <Account signedIn={signedIn} />
        </div>
      </header>
    </>
  );
}

/** The same bar on the landing page: it stands on the wall, where the name is already. */
export function WallHeader({ signedIn = false }: { signedIn?: boolean }) {
  const t = useT();
  return (
    <header className="wall absolute inset-x-0 top-0 z-10 bg-transparent">
      <div className="mx-auto flex min-h-18 max-w-[1400px] flex-wrap items-center gap-x-2 gap-y-2 px-4 py-3 sm:flex-nowrap sm:gap-x-6 md:px-8 lg:min-h-22 lg:px-12">
        <p className="order-last w-full text-small/tight font-semibold sm:text-body sm:order-none sm:me-auto sm:w-auto sm:min-w-0">{t("US citizenship test practice")}</p>
        <NavLinks items={NAV} />
        <div className="me-auto lg:hidden sm:me-0">
          <LanguageMenu compact />
        </div>
        <Account signedIn={signedIn} />
      </div>
    </header>
  );
}

function Account({ signedIn }: { signedIn: boolean }) {
  const t = useT();
  return (
    <div className="flex shrink-0 items-center gap-2">
      <div className="hidden lg:contents">
        <LanguageMenu />
      </div>
      {signedIn ? (
        <LinkButton href="/start" size="sm">
          {t("Open PassN400")}
        </LinkButton>
      ) : (
        <>
          <LinkButton href="/sign-in" variant="secondary" size="sm" className="border border-border-control">
            {t("Log in")}
          </LinkButton>
          <LinkButton href="/sign-up" size="sm">
            {t("Start free")}
          </LinkButton>
        </>
      )}
    </div>
  );
}

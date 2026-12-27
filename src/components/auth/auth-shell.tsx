"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useT } from "@/components/i18n/lang-provider";
import { LanguageMenu } from "@/components/i18n/language-menu";
import wallTall from "@/images/room/wall-tall.webp";
import wallWide from "@/images/room/wall-wide.webp";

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
      <div className="grid flex-1 grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:grid-rows-1">
      {/* The room: a strip of the wall on phones, half the page on a computer. */}
      <div aria-hidden className="relative h-[38vw] max-h-60 overflow-clip lg:order-last lg:h-auto lg:max-h-none">
        <picture>
          <source media="(max-width: 63.99rem)" srcSet={wallWide.src} />
          <img src={wallTall.src} alt="" className="absolute inset-0 size-full object-cover object-[50%_62%] lg:object-[50%_60%]" />
        </picture>
      </div>
      <main className="mx-auto w-full max-w-[448px] px-4 pt-8 pb-16 md:pt-16 lg:pt-24">
        <h1 className="text-title-1 text-foreground">{title}</h1>
        <p className="mt-2 text-body wrap-anywhere text-muted">{description}</p>
        {children && <div className="mt-8">{children}</div>}
        {footer && <p className="mt-6 text-body text-muted">{footer}</p>}
      </main>
      </div>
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

/** The PassN400 name alone, for pages where site navigation would distract. */
export function BrandBar() {
  const t = useT();
  return (
    <header className="wood">
      <div className="page flex h-15 items-center justify-between gap-2">
      <Link
        href="/"
        aria-label={t("PassN400 home")}
        className="flex min-h-11 items-center font-name text-xl tracking-tight text-brand-text lining-nums min-[24rem]:text-2xl"
      >
        {t("PassN400")}
      </Link>
      <LanguageMenu />
      </div>
    </header>
  );
}

import type { CSSProperties } from "react";
import Link from "next/link";
import { LinkButton } from "@/components/ui/button";
import { HeroDemo } from "./hero-demo";
import { ProductView } from "./product-view";
import { getT } from "@/lib/i18n/server";

const at = (ms: number) => ({ "--at": `${ms}ms` }) as CSSProperties;

export async function Hero() {
  const t = await getT();
  return (
    <section className="page pt-10 pb-16 md:pt-16 md:pb-24 lg:pb-32">
      <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <h1 className="enter text-display text-balance text-foreground">{t("Pass your US citizenship test.")}</h1>
          <p className="enter mt-5 max-w-xl text-reading text-muted" style={at(90)}>
            {t("Practice with the official USCIS questions, out loud or in writing, and see what to study next.")}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            <div className="enter" style={at(180)}>
              <LinkButton href="/try" size="lg">
                {t("Start free diagnostic")}
              </LinkButton>
            </div>
            <div className="enter" style={at(250)}>
              <Link href="#waitlist" className="press inline-flex min-h-11 items-center text-body text-brand-text">
                <span className="link-draw">{t("Join the waitlist")}</span>
              </Link>
            </div>
          </div>
        </div>
        <HeroDemo />
      </div>
      <div className="mt-16 md:mt-24">
        <ProductView />
      </div>
    </section>
  );
}

import Link from "next/link";
import { SectionHeading } from "./section-heading";
import { WaitlistForm } from "./waitlist-form";
import { getT } from "@/lib/i18n/server";

export async function FinalCta() {
  const t = await getT();
  return (
    <section
      id="waitlist"
      aria-labelledby="waitlist-title"
      className="border-t border-border py-16 md:py-24 lg:py-32"
    >
      <div className="page grid gap-12 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-16">
        <div>
          <SectionHeading
            id="waitlist-title"
            title={t("Your interview deserves a plan, not a guess.")}
            description={t("Try five questions today, or leave your email and we'll write when there is news.")}
          />
          <p data-reveal="fade" className="mt-6 text-body text-muted">
            {t("Ready now?")}{" "}
            <Link href="/try" className="link-draw text-brand-text">
              {t("Start the free diagnostic")}
            </Link>
          </p>
        </div>
        <div data-reveal="object" className="relative rounded-2xl border border-border bg-surface p-4 sm:p-8">
          <WaitlistForm />
        </div>
      </div>
    </section>
  );
}

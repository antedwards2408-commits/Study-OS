import { SectionHeading } from "./section-heading";
import { WaitlistForm } from "./waitlist-form";
import { getT } from "@/lib/i18n/server";

/** For people who don't start today. */
export async function Waitlist() {
  const t = await getT();
  return (
    <section id="waitlist" aria-labelledby="waitlist-title" className="border-t border-border bg-surface-sunken py-14 md:py-20">
      <div className="mx-auto grid max-w-[1400px] gap-x-16 gap-y-8 px-4 md:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:px-12">
        <SectionHeading
          id="waitlist-title"
          title={t("Not starting today?")}
          description={t("Leave your email and we'll write when there is important news.")}
        />
        <WaitlistForm />
      </div>
    </section>
  );
}

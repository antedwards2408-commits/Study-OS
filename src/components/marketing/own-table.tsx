import Image from "next/image";
import bakery from "@/images/room/bakery.webp";
import kitchen from "@/images/room/kitchen.webp";
import sofa from "@/images/room/sofa.webp";
import { cn } from "@/lib/utils";
import { getT } from "@/lib/i18n/server";

/** How one missed question comes back. The days are Monday to Friday of any week. */
const WEEK = [
  { day: 4, question: "How many amendments does the U.S. Constitution have?", label: "Not yet", tone: "text-danger" },
  { day: 5, question: "How many amendments does the U.S. Constitution have?", label: "Right", tone: "text-success" },
  { day: 8, question: "How many amendments does the U.S. Constitution have?", label: "Right again", tone: "text-success" },
  { day: 8, question: "What is the economic system of the United States?", label: "New", tone: "" },
];

/** People studying at their own tables, and what a week there looks like. */
export async function OwnTable() {
  const t = await getT();
  const weekday = (day: number) =>
    new Date(Date.UTC(2027, 0, day)).toLocaleDateString(t.locale, { weekday: "long", timeZone: "UTC" });
  return (
    <section aria-labelledby="table-title" className="pb-18 md:pb-24 lg:pb-32">
      <div className="mx-auto max-w-[1400px] md:px-8 lg:px-12">
        <div className="grid h-[58vw] grid-cols-[7fr_5fr] gap-2.5 px-4 md:h-[clamp(260px,33vw,500px)] md:grid-cols-[5fr_4fr_3fr] md:gap-5 md:px-0">
          {[kitchen, sofa, bakery].map((photo, i) => (
            <Image key={photo.src} src={photo} alt="" unoptimized className={cn("size-full min-h-0 object-cover", i === 2 && "hidden md:block")} />
          ))}
        </div>
        <div className="mt-9 grid gap-x-16 gap-y-10 px-4 md:mt-12 md:px-0 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div>
            <h2 id="table-title" className="text-display text-balance">
              {t("Practice at your own table first.")}
            </h2>
            <p className="mt-5 max-w-[44ch] text-reading text-muted">
              {t("Tell PassN400 how many minutes you have. It picks questions from your weak topics and brings back the ones you missed.")}
            </p>
          </div>
          <div>
            <ol className="border-t-2 border-foreground">
              {WEEK.map(({ day, question, label, tone }, i) => (
                <li
                  key={i}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-5 gap-y-1 border-b border-border py-4 md:grid-cols-[7rem_minmax(0,1fr)_auto]"
                >
                  <span className="font-semibold first-letter:uppercase">{weekday(day)}</span>
                  <span lang="en" className="order-last col-span-2 text-xl leading-snug font-normal md:order-none md:col-span-1">
                    <span className="font-serif">{question}</span>
                  </span>
                  <span className={cn("font-semibold whitespace-nowrap", tone)}>{t(label)}</span>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-small text-muted">{t("A sample week.")}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

import { getImageProps } from "next/image";
import { LinkButton } from "@/components/ui/button";
import wallTall from "@/images/room/wall-tall.webp";
import wallWide from "@/images/room/wall-wide.webp";
import { freeDaysOn, lastFreeDay } from "@/lib/billing/free-days";
import { loadTickets } from "@/lib/exam/tickets";
import { getSessionUser } from "@/lib/supabase/session-user";
import { getT } from "@/lib/i18n/server";
import { WallHeader } from "./site-header";
import { TicketMachine } from "./ticket-machine";

/** The wall with the product's name on it, the ticket machine and the officer. */
export async function Hero() {
  const t = await getT();
  const [questions, user] = await Promise.all([loadTickets(t.lang), getSessionUser()]);
  const { props: tall } = getImageProps({ src: wallTall, alt: "", unoptimized: true });
  const { props: wide } = getImageProps({
    src: wallWide,
    alt: "PassN400",
    unoptimized: true,
    loading: "eager",
    fetchPriority: "high",
  });
  const wall = (
    <>
      <h1>
        <picture>
          <source media="(max-width: 35rem)" srcSet={tall.src} />
          <img {...wide} alt="PassN400" className="sign-wall" />
        </picture>
      </h1>
      <WallHeader signedIn={user !== null} />
    </>
  );
  if (questions.length > 0) return <TicketMachine questions={questions}>{wall}</TicketMachine>;

  // The questions can't be loaded: the room without its machine.
  return (
    <>
      <div className="sign">{wall}</div>
      <div className="wood">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-4 px-4 py-8 md:px-8 lg:px-12">
          <p className="text-question">
            {freeDaysOn()
              ? t("Everything is free for everyone through {date}.", { date: lastFreeDay(t.locale) })
              : t("Practice for the US citizenship civics test with official USCIS questions and a daily plan.")}
          </p>
          <LinkButton href="/sign-up" size="lg">
            {t("Start free")}
          </LinkButton>
        </div>
      </div>
    </>
  );
}

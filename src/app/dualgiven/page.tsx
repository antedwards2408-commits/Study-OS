import type { Metadata, Viewport } from "next";
import Image, { getImageProps } from "next/image";
import { Check, ChevronDown, X } from "lucide-react";
import { Student } from "@/components/dualgiven/student";
import { WaitlistForm } from "@/components/dualgiven/waitlist-form";
import { SectionHeading } from "@/components/marketing/section-heading";
import { LinkButton } from "@/components/ui/button";
import desk from "@/images/briefing-room/desk.webp";
import end from "@/images/briefing-room/end.webp";
import card from "@/images/briefing-room/card.webp";
import headset from "@/images/briefing-room/headset.webp";
import report from "@/images/briefing-room/report.webp";
import board from "@/images/briefing-room/board.webp";
import wallTall from "@/images/briefing-room/wall-tall.webp";
import wallWide from "@/images/briefing-room/wall-wide.webp";
import "./dualgiven.css";

const text = {
  title: "DualGiven: teach a student who gets things wrong",
  description:
    "Checkride practice for flight instructor applicants. Teach an AI student out loud, catch its mistakes, and see which ones got past you. Join the waitlist.",
};

export const metadata: Metadata = {
  ...text,
  openGraph: { type: "website", siteName: "DualGiven", locale: "en_US", ...text },
  twitter: { card: "summary_large_image", ...text },
};

export const viewport: Viewport = { viewportFit: "cover", themeColor: "#15293a" };

const STEPS = [
  {
    title: "The student is wrong",
    body: "It says something a real student might believe. Now and then it's right, so you can't just disagree.",
    picture: card,
  },
  {
    title: "You teach out loud",
    body: "Explain it, ask questions, describe what you'd draw on the board. No multiple choice.",
    picture: board,
  },
  {
    title: "It talks back",
    body: "It asks why, gets confused, and holds on to the mistake until your explanation works.",
    picture: headset,
  },
  {
    title: "You see what got past",
    body: "Every mistake you caught or let through, with the FAA source for the right answer.",
    picture: report,
  },
];

/** Made up for the page, and labelled as a sample. */
const SAMPLE = [
  { at: "1:10", said: "“I can't stall if I keep my speed up.”", caught: true, note: "You asked about pulling back at high speed." },
  { at: "3:25", said: "“More inside rudder tightens the turn to final.”", caught: false, note: "You said “okay” and moved on." },
  { at: "5:40", said: "“The stall horn means the wing has stalled.”", caught: true, note: "Corrected, but you didn't check that it stuck." },
  { at: "8:05", said: "“Flaps let us fly slower because they add drag.”", caught: false, note: "You talked about drag and never got to lift." },
];

const FAQS = [
  {
    q: "Can I use it today?",
    a: "No. The five questions at the top of this page are all there is so far. We're finding out whether enough instructor applicants want it before we build the rest. If we don't go ahead, we'll tell you.",
  },
  {
    q: "Who is it for?",
    a: "People preparing for the FAA flight instructor checkride. You already know the material as a pilot. This is practice at teaching it to someone who doesn't, and at noticing when they've got it wrong.",
  },
  {
    q: "What will it cost?",
    a: "We haven't set a price. The waitlist is free, and joining it doesn't commit you to anything.",
  },
  {
    q: "Does it replace my instructor?",
    a: "No. Your instructor trains you and signs you off. DualGiven is for the evenings when you need to teach a lesson out loud and nobody is around to play the student.",
  },
  {
    q: "What if the AI gets something wrong?",
    a: "AI can make mistakes, so we don't plan to let it make up the material. The student's mistakes and the right answers will be written in advance from FAA handbooks and regulations, and each will name its source so that you can check it.",
  },
  {
    q: "Is it approved by the FAA?",
    a: "No. DualGiven is an independent study tool. It isn't approved by or affiliated with the FAA, and it can't guarantee that you pass.",
  },
  {
    q: "What do you do with my email?",
    a: "We write to you about DualGiven and nothing else. Reply to any of those emails if you want us to delete it.",
  },
];

const column = "mx-auto max-w-[1400px] px-4 md:px-8 lg:px-12";

export default function DualGiven() {
  const { props: tall } = getImageProps({ src: wallTall, alt: "", unoptimized: true });
  const { props: wide } = getImageProps({
    src: wallWide,
    alt: "DualGiven",
    unoptimized: true,
    loading: "eager",
    fetchPriority: "high",
  });
  return (
    // English whatever language is picked on the rest of the site.
    <div lang="en" dir="ltr" className="briefing flex flex-1 flex-col">
      <main className="flex-1">
        <Student>
          <h1>
            <picture>
              <source media="(max-width: 35rem)" srcSet={tall.src} />
              <img {...wide} alt="DualGiven" className="sign-wall" />
            </picture>
          </h1>
          <header className="wall absolute inset-x-0 top-0 z-10 bg-transparent">
            <div className={`${column} flex min-h-18 items-center justify-between gap-4 py-3 lg:min-h-22`}>
              <p className="max-w-[22ch] text-small/tight font-semibold sm:max-w-none sm:text-body">
                Checkride practice for future flight instructors
              </p>
              <LinkButton href="#waitlist" size="sm" className="shrink-0">
                Join the waitlist
              </LinkButton>
            </div>
          </header>
        </Student>

        <section aria-labelledby="lesson-title" className="pt-18 md:pt-24 lg:pt-32">
          <div className={column}>
            <h2 id="lesson-title" className="max-w-[21ch] text-display text-balance">
              On the checkride, the examiner can play your student.
            </h2>
            <p className="mt-5 max-w-[58ch] text-reading text-muted">
              Knowing the answer isn&apos;t enough then. You have to hear the mistake and teach your way out of it. DualGiven will
              let you practice that alone, as often as you like.
            </p>
          </div>
          {/* One long desk with the captions under it; on phones a picture for each. */}
          <Image src={desk} alt="" unoptimized className="mt-14 hidden h-auto w-full md:block" />
          <ol className="mt-10 grid grid-cols-2 gap-x-4 gap-y-9 px-4 pb-18 md:mt-6 md:grid-cols-4 md:gap-0 md:px-0 md:pb-24 lg:pb-32">
            {STEPS.map((step) => (
              <li key={step.title} className="md:px-[clamp(14px,2.4vw,40px)]">
                <Image src={step.picture} alt="" unoptimized className="mb-3 h-auto w-full md:hidden" />
                <h3 className="text-title-3 md:text-xl">{step.title}</h3>
                <p className="mt-1.5 max-w-[34ch] text-body text-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="report-title" className="border-t border-border bg-surface-sunken py-18 md:py-24 lg:py-32">
          <div className={`${column} grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]`}>
            <SectionHeading
              id="report-title"
              title="See the mistakes you nodded along to."
              description="A friend playing the student may not notice what you missed. After each lesson, you'll get every mistake in order, and what you did with it."
            />
            <div className="border-t-2 border-foreground bg-surface">
              <p className="flex flex-wrap justify-between gap-x-6 border-b border-border px-4 py-3 text-small text-muted sm:px-6">
                <span className="font-semibold text-foreground">Lesson: stalls and slow flight</span>
                <span>Sample, not a real person&apos;s report</span>
              </p>
              <ol>
                {SAMPLE.map((row) => {
                  const Icon = row.caught ? Check : X;
                  return (
                    <li key={row.at} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-2 border-b border-border px-4 py-4 sm:grid-cols-[3.5rem_minmax(0,1fr)_auto] sm:px-6">
                      <span className="font-name text-xl text-muted lining-nums">{row.at}</span>
                      <div>
                        <p className="font-serif text-xl/7">{row.said}</p>
                        <p className="mt-1 text-body text-muted">{row.note}</p>
                      </div>
                      <p
                        className={`col-start-2 mt-2 flex items-center gap-1.5 self-start text-small font-semibold sm:col-start-3 sm:mt-1 ${row.caught ? "text-success" : "text-danger"}`}
                      >
                        <Icon className="h-4 w-4" strokeWidth={2.5} aria-hidden />
                        {row.caught ? "Caught" : "Got past you"}
                      </p>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </section>

        <section aria-labelledby="faq-title" className="py-18 md:py-24 lg:py-32">
          <div className={`${column} grid gap-9 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16`}>
            <div className="self-start lg:sticky lg:top-24">
              <SectionHeading id="faq-title" title="Questions, answered honestly" />
            </div>
            <div className="border-t-2 border-foreground">
              {FAQS.map((item) => (
                <details key={item.q} className="disclosure group border-b border-border">
                  <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-4 text-title-3 md:text-xl [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <ChevronDown
                      className="h-5 w-5 shrink-0 text-muted transition-[rotate] duration-(--dur-sheet) ease-out group-open:rotate-180 motion-reduce:transition-none"
                      strokeWidth={1.5}
                      aria-hidden
                    />
                  </summary>
                  <p className="max-w-prose pb-6 text-body text-muted">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section id="waitlist" aria-labelledby="waitlist-title" className="briefing-end shade relative scroll-mt-0 overflow-clip">
          <Image src={end} alt="" unoptimized />
          <div className="px-4 pt-9 pb-12 md:px-8 min-[60rem]:absolute min-[60rem]:inset-y-0 min-[60rem]:left-0 min-[60rem]:flex min-[60rem]:w-[44%] min-[60rem]:items-center min-[60rem]:p-0 min-[60rem]:pl-[calc(max(0px,50vw-700px)+2rem)] lg:pl-[calc(max(0px,50vw-700px)+3rem)]">
            <div className="w-full max-w-[460px]">
              <h2 id="waitlist-title" className="text-display text-balance">
                Be first to teach it.
              </h2>
              <p className="mt-3 mb-6 text-body font-medium lg:text-reading">
                DualGiven isn&apos;t built yet. Leave your email and we&apos;ll write when the first lesson is ready.
              </p>
              <WaitlistForm />
            </div>
          </div>
        </section>
      </main>

      <footer className="wood">
        <div className={`${column} grid gap-x-16 gap-y-5 py-12 md:py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]`}>
          <p className="font-name text-4xl tracking-tight">DualGiven</p>
          <p className="max-w-prose text-small text-muted">
            An independent study tool, still being planned. Not approved by or affiliated with the Federal Aviation Administration.
            It doesn&apos;t replace training from an authorized instructor and can&apos;t guarantee that you pass.
          </p>
        </div>
      </footer>
    </div>
  );
}

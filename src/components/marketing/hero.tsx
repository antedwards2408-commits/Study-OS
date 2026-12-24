import { Fragment, type CSSProperties } from "react";
import Link from "next/link";
import { LinkButton } from "@/components/ui/button";
import { ProductView } from "./product-view";

const at = (ms: number) => ({ "--at": `${ms}ms` }) as CSSProperties;

// Said at a speaking pace, with a short beat before the last word.
const HEADLINE = [
  { word: "Know", ms: 0 },
  { word: "when", ms: 70 },
  { word: "you're", ms: 140 },
  { word: "ready.", ms: 330 },
];

export function Hero() {
  return (
    <section className="page pt-16 pb-16 md:pt-24 md:pb-24 lg:pb-32">
      <div className="hero-copy">
        <h1
          className="text-display text-balance text-foreground"
          style={{ "--rise": "0.4em" } as CSSProperties}
        >
          {HEADLINE.map(({ word, ms }, i) => (
            <Fragment key={word}>
              {i > 0 && " "}
              <span className="enter inline-block" style={at(ms)}>
                {word}
              </span>
            </Fragment>
          ))}
        </h1>
        <p className="enter mt-6 max-w-2xl text-reading text-muted" style={at(420)}>
          Practice for the US citizenship civics test with the official USCIS questions. StudyOS
          finds your weak topics, builds a short plan for each day, and tells you honestly how close
          you are to passing.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
          <div className="enter" style={at(540)}>
            <LinkButton href="/sign-up" size="lg">
              Start free diagnostic
            </LinkButton>
          </div>
          <div className="enter" style={at(620)}>
            <Link
              href="#waitlist"
              className="press inline-flex min-h-11 items-center text-body text-brand-text"
            >
              <span className="link-draw">Join the waitlist</span>
            </Link>
          </div>
        </div>
      </div>
      <div className="mt-16 md:mt-24">
        <ProductView />
      </div>
    </section>
  );
}

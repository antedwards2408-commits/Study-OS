import type { Metadata } from "next";
import { SiteHeader } from "@/components/marketing/site-header";
import { Hero } from "@/components/marketing/hero";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { ItemTypes } from "@/components/marketing/item-types";
import { BuiltForIen } from "@/components/marketing/built-for-ien";
import { PricingTeaser } from "@/components/marketing/pricing-teaser";
import { Faq } from "@/components/marketing/faq";
import { FinalCta } from "@/components/marketing/final-cta";
import { SiteFooter } from "@/components/marketing/site-footer";
import { MotionStyles, RevealObserver } from "@/components/marketing/motion";

const TITLE = "StudyOS: NCLEX-RN prep for internationally educated nurses";
const DESCRIPTION =
  "An adaptive AI coach with a daily study plan, an honest readiness score, every Next Generation NCLEX item type, and fair regional pricing from $19.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    "NCLEX-RN prep",
    "Next Generation NCLEX",
    "NGN practice questions",
    "internationally educated nurses",
    "Filipino nurses NCLEX",
    "Indian nurses NCLEX",
    "Nigerian nurses NCLEX",
  ],
  openGraph: {
    type: "website",
    siteName: "StudyOS",
    title: TITLE,
    description: DESCRIPTION,
    locale: "en_US",
  },
  twitter: {
    card: "summary",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export default function Home() {
  return (
    <div className="flex flex-1 flex-col overflow-x-clip">
      <MotionStyles />
      <SiteHeader />
      <main className="flex-1">
        <Hero />
        <HowItWorks />
        <ItemTypes />
        <BuiltForIen />
        <PricingTeaser />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
      <RevealObserver />
    </div>
  );
}

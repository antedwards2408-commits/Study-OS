import type { Metadata } from "next";
import { SiteHeader } from "@/components/marketing/site-header";
import { Hero } from "@/components/marketing/hero";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { PracticeExams } from "@/components/marketing/practice-exams";
import { BuiltForApplicants } from "@/components/marketing/built-for-applicants";
import { PricingTeaser } from "@/components/marketing/pricing-teaser";
import { Faq } from "@/components/marketing/faq";
import { FinalCta } from "@/components/marketing/final-cta";
import { Reviews } from "@/components/marketing/reviews";
import { SiteFooter } from "@/components/marketing/site-footer";
import { RevealObserver } from "@/components/marketing/reveal-observer";
import { getT } from "@/lib/i18n/server";

const TITLE = "PassN400: practice for the US citizenship civics test";
const DESCRIPTION =
  "Official USCIS civics questions, practice tests, a mock interview with an AI officer, reading and writing practice, and a short daily plan.";

const META: Metadata = {
  keywords: [
    "US citizenship test practice",
    "naturalization test",
    "2025 civics test",
    "128 civics questions",
    "2008 civics test",
    "100 civics questions",
    "65/20 civics test",
  ],
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  const text = { title: t(TITLE), description: t(DESCRIPTION) };
  return {
    ...META,
    ...text,
    openGraph: { type: "website", siteName: "PassN400", ...text, locale: t.locale.split("-").slice(0, 2).join("_") },
    twitter: { card: "summary", ...text },
  };
}

export default function Home() {
  return (
    <div className="public-page flex flex-1 flex-col overflow-x-clip">
      <SiteHeader />
      <main className="flex-1">
        <Hero />
        <HowItWorks />
        <PracticeExams />
        <BuiltForApplicants />
        <Reviews />
        <PricingTeaser />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
      <RevealObserver />
    </div>
  );
}

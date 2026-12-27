import type { Metadata } from "next";
import { AcrossTheDesk } from "@/components/marketing/across-the-desk";
import { Faq } from "@/components/marketing/faq";
import { Hero } from "@/components/marketing/hero";
import { Languages } from "@/components/marketing/languages";
import { OwnTable } from "@/components/marketing/own-table";
import { Price } from "@/components/marketing/price";
import { Reviews } from "@/components/marketing/reviews";
import { SiteFooter } from "@/components/marketing/site-footer";
import { Waitlist } from "@/components/marketing/waitlist";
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
    twitter: { card: "summary_large_image", ...text },
  };
}

export default function Home() {
  return (
    <div className="public-page flex flex-1 flex-col overflow-x-clip">
      <main className="flex-1">
        <Hero />
        <AcrossTheDesk />
        <OwnTable />
        <Languages />
        <Reviews />
        <Price />
        <Faq />
        <Waitlist />
      </main>
      <SiteFooter wide />
    </div>
  );
}

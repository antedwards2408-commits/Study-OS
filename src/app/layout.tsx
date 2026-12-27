import type { Metadata, Viewport } from "next";
import { Albert_Sans, Young_Serif } from "next/font/google";
import "./globals.css";
import { LangProvider } from "@/components/i18n/lang-provider";
import { LANGUAGES, direction } from "@/lib/i18n/languages";
import { getLang, getT } from "@/lib/i18n/server";
import { siteUrl } from "@/lib/site";

const albert = Albert_Sans({
  variable: "--font-albert",
  subsets: ["latin"],
});

const young = Young_Serif({
  variable: "--font-young",
  weight: "400",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    // The address of the link-preview picture.
    metadataBase: new URL(siteUrl()),
    title: "PassN400",
    description: t("Practice for the US citizenship civics test with official USCIS questions and a daily plan."),
  };
}

// "cover" exposes the safe-area insets the bottom bar pads for.
export const viewport: Viewport = { viewportFit: "cover", themeColor: "#2a1a10" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const lang = await getLang();
  return (
    <html
      lang={LANGUAGES[lang].tag}
      dir={direction(lang)}
      // The page is in the language they picked, so the browser must not translate it back.
      translate={lang === "en" ? undefined : "no"}
      data-scroll-behavior="smooth"
      className={`${albert.variable} ${young.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <LangProvider lang={lang}>{children}</LangProvider>
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { CountVisit } from "@/components/count-visit";
import { LangProvider } from "@/components/i18n/lang-provider";
import { LANGUAGES, direction } from "@/lib/i18n/languages";
import { getLang, getT } from "@/lib/i18n/server";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: "PassN400",
    description: t("Practice for the US citizenship civics test with official USCIS questions and a daily plan."),
  };
}

// "cover" exposes the safe-area insets the bottom bar pads for.
export const viewport: Viewport = { viewportFit: "cover", themeColor: "#fafafa" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const lang = await getLang();
  return (
    <html
      lang={LANGUAGES[lang].tag}
      dir={direction(lang)}
      // The page is in the language they picked, so the browser must not translate it back.
      translate={lang === "en" ? undefined : "no"}
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <LangProvider lang={lang}>{children}</LangProvider>
        <CountVisit />
      </body>
    </html>
  );
}

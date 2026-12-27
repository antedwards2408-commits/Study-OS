import Image from "next/image";
import desk from "@/images/room/desk.webp";
import form from "@/images/room/form.webp";
import papers from "@/images/room/papers.webp";
import pen from "@/images/room/pen.webp";
import tiles from "@/images/room/tiles.webp";
import { CIVICS_2025 } from "@/lib/exam/civics";
import { getT } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n/translate";

type Text = Parameters<T>;

const PARTS: { title: string; body: Text; picture: typeof papers }[] = [
  { title: "Your papers", body: ["The officer checks who you are and looks at your documents."], picture: papers },
  { title: "Your form", body: ["Questions about your N-400: where you live, your work, your trips."], picture: form },
  {
    title: "Reading and writing",
    body: ["You read one sentence aloud and write one down. You get up to three tries at each."],
    picture: pen,
  },
  {
    title: "Civics",
    body: [
      "Up to {asked} of the {bank} official questions. With {need} right answers, you pass.",
      { asked: CIVICS_2025.asked, bank: CIVICS_2025.bank, need: CIVICS_2025.need },
    ],
    picture: tiles,
  },
];

/** The four parts of the interview, as things on the officer's desk. */
export async function AcrossTheDesk() {
  const t = await getT();
  return (
    <section id="interview" aria-labelledby="interview-title" className="scroll-mt-0 pt-18 md:pt-24 lg:pt-32">
      <h2 id="interview-title" className="mx-auto max-w-[1400px] px-4 text-display text-balance md:px-8 lg:px-12">
        <span className="block max-w-[19ch]">{t("Four things happen across that desk.")}</span>
      </h2>
      {/* One long desk with the captions under it; on phones a picture for each. */}
      <Image src={desk} alt="" unoptimized className="mt-14 hidden h-auto w-full md:block" />
      <ol className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 px-4 pb-18 md:mt-6 md:grid-cols-4 md:gap-0 md:px-0 md:pb-24 lg:pb-32">
        {PARTS.map((part) => (
          <li key={part.title} className="md:px-[clamp(14px,2.4vw,40px)]">
            <Image src={part.picture} alt="" unoptimized className="mb-3 h-auto w-full md:hidden" />
            <h3 className="text-title-3 md:text-xl">{t(part.title)}</h3>
            <p className="mt-1.5 max-w-[34ch] text-body text-muted">{t(...part.body)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

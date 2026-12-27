import { LinkButton } from "@/components/ui/button";
import { CIVICS_2008, CIVICS_2025 } from "@/lib/exam/civics";
import { getT } from "@/lib/i18n/server";
import { PriceWall } from "./price-wall";

/** The price, near the end of the landing page. */
export async function Price() {
  const t = await getT();
  return (
    <section id="price" aria-labelledby="price-title">
      <PriceWall>
        <h2 id="price-title" className="text-display text-balance">
          {t("Once. Nothing renews.")}
        </h2>
        <p className="mt-4 text-body font-medium lg:text-reading">
          {t("All {bank} official questions of the 2025 test, the {bank2} of the 2008 test, every practice test, mock interviews and a tutor that knows your results. You pay once and nothing renews.", { bank: CIVICS_2025.bank, bank2: CIVICS_2008.bank })}
        </p>
        <p className="mt-3 text-body font-medium lg:text-reading">{t("Not satisfied? You get a full refund.")}</p>
        <LinkButton href="/pricing" size="lg" className="mt-6">
          {t("See what you get")}
        </LinkButton>
      </PriceWall>
    </section>
  );
}

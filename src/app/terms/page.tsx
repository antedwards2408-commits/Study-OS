import Link from "next/link";
import { LegalPage } from "@/components/public/legal-page";
import { linkClass } from "@/components/public/public-page";
import { DAILY_AI_LIMIT } from "@/lib/ai/limit";
import { FULL_ACCESS } from "@/lib/billing/pricing";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta("Terms", "The rules for using PassN400, in plain words.");

export default async function TermsPage() {
  const t = await getT();
  const link = (href: string, text: string) => (
    <Link href={href} className={linkClass}>
      {text}
    </Link>
  );
  return (
    <LegalPage
      title={t("Terms")}
      summary={t("PassN400 helps you practice for the US citizenship test. When you use it, you agree to these rules.")}
      sections={[
        {
          title: t("What PassN400 is"),
          text: [
            t("PassN400 is an independent study tool. It is not part of USCIS or any government agency. It does not give legal advice. For questions about your own case, ask a lawyer or an accredited representative."),
            t("We can't promise that you will pass. The officer decides, and the test can change. Check uscis.gov before your interview."),
          ],
        },
        {
          title: t("Your account"),
          text: [
            t("One account is for one person. Keep your password to yourself. You can delete your account in Settings at any time."),
          ],
        },
        {
          title: t("Paying"),
          text: [
            t("Full access costs ${usd}, paid once. Nothing renews. Taxes may apply at checkout. Paddle is the seller and sends your receipt, so Paddle's buyer terms apply to the payment as well.", { usd: FULL_ACCESS.usd }),
            t.rich("If you are not satisfied, you get a full refund: see {link}.", { link: link("/refunds", t("Refunds")) }),
          ],
        },
        {
          title: t("Groups"),
          text: [
            t("Whoever pays for a group gets one link to share. Each person who joins takes one place and gets their own full access. Places can't be sold on."),
          ],
        },
        {
          title: t("Fair use"),
          list: true,
          text: [
            t("Don't share your account, copy the site or try to break it."),
            t("You can use the AI up to {count} times a day, in the tutor and the mock interview together. One interview answer can count as two.", { count: DAILY_AI_LIMIT }),
            t("If someone breaks these rules badly, we can close their account."),
          ],
        },
        {
          title: t("The AI can be wrong"),
          text: [
            t("The questions and official answers come from USCIS. The tutor, the AI officer and the translations are made by a computer and can make mistakes. When something matters, check it at uscis.gov."),
          ],
        },
        {
          title: t("If something goes wrong"),
          text: [
            t("We work to keep PassN400 running and correct, but we offer it as it is. As far as the law allows, we don't pay for losses that come from using it, beyond what you paid us."),
          ],
        },
        {
          title: t("Changes and questions"),
          text: [
            t("If we change these rules, we change the date on this page. The English version counts."),
            t.rich("Questions? Write to us on the {link}.", { link: link("/contact", t("contact page")) }),
          ],
        },
      ]}
    />
  );
}

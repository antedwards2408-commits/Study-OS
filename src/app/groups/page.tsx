import { FaqList, type FaqItem } from "@/components/marketing/faq-list";
import { GroupCheckout } from "@/components/groups/group-checkout";
import { PublicPage } from "@/components/public/public-page";
import { Card } from "@/components/ui/card";
import { PageTop } from "@/components/ui/page-top";
import { FULL_ACCESS, GROUP } from "@/lib/billing/pricing";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta(
  "For groups",
  "Citizenship test practice for libraries, churches and citizenship classes: one payment, one link, full access for everyone.",
);

const STEPS = [
  { title: "Pay once", body: "Choose how many people you have. Each place costs the same, and nothing renews." },
  { title: "Share one link", body: "Put it in a message, on a poster or on the board. Nobody needs a card." },
  { title: "Everyone studies on their own", body: "Each person gets their own account with full access, in any of our languages." },
];

const QUESTIONS: FaqItem[] = [
  {
    q: "What does each person get?",
    a: "The same as anyone who buys full access: every official question, all practice tests, mock interviews, the N-400 words and the tutor, with no end date.",
  },
  {
    q: "Can I see how my learners do?",
    a: "You see how many places are taken. You don't see names, answers or scores: citizenship is private, and people practice more freely that way.",
  },
  {
    q: "What if someone already has an account?",
    a: "They open the link, log in and join. People who already have full access don't use up a place.",
  },
  {
    q: "What if we don't need all the places?",
    a: "They stay open. You can share the link with your next class until all places are taken.",
  },
  {
    q: "Can we get our money back?",
    a: "Yes. If you are not satisfied, you get a full refund. The access of everyone in the group then ends.",
  },
];

export default async function GroupsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const [t, { name, places }] = await Promise.all([getT(), searchParams]);
  const asked = Number(places);
  const allowed = Number.isInteger(asked) && asked >= GROUP.minPlaces && asked <= GROUP.maxPlaces;
  return (
    <PublicPage>
      <PageTop title={t("Help your whole class pass")} picture="papers">
        <p className="mt-3 max-w-prose text-body text-muted">
          {t("For libraries, churches and citizenship classes. One payment gives everyone full access, for ${usd} a person.", { usd: FULL_ACCESS.usd })}
        </p>
      </PageTop>
      <div className="mt-10 grid items-start gap-12 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-16">
        <div>
          <ol className="border-b border-border">
            {STEPS.map((step, i) => (
              <li key={step.title} className="flex gap-6 border-t border-border py-6">
                <span className="font-name text-2xl text-ticket-cross lining-nums">{i + 1}</span>
                <div>
                  <h2 className="text-title-3 text-foreground">{t(step.title)}</h2>
                  <p className="mt-1 max-w-prose text-body text-muted">{t(step.body)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <Card className="sm:p-8 lg:sticky lg:top-24">
          <h2 className="mb-6 text-title-2 text-foreground">{t("Your group")}</h2>
          <GroupCheckout
            initialName={typeof name === "string" ? name.slice(0, GROUP.maxName) : ""}
            initialPlaces={allowed ? asked : 10}
          />
        </Card>
      </div>
      <section aria-labelledby="groups-faq" className="mt-16 grid gap-8 md:mt-24 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
        <h2 id="groups-faq" className="text-title-1 text-foreground">
          {t("Questions from groups")}
        </h2>
        <FaqList items={QUESTIONS} />
      </section>
    </PublicPage>
  );
}

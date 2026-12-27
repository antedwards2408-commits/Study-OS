import Link from "next/link";
import { LegalPage } from "@/components/public/legal-page";
import { linkClass } from "@/components/public/public-page";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta("Privacy", "What PassN400 saves about you, who sees it and how to delete it.");

export default async function PrivacyPage() {
  const t = await getT();
  const contact = (
    <Link href="/contact" className={linkClass}>
      {t("contact page")}
    </Link>
  );
  return (
    <LegalPage
      title={t("Privacy")}
      summary={t("We save what we need to run PassN400, and nothing else. We don't sell it, we show no ads, and we don't send it to USCIS.")}
      sections={[
        {
          title: t("What we save"),
          list: true,
          text: [
            t("Your name, your email address and your password. The password is stored so that nobody can read it, not even us. If you sign in with Google, Google tells us your name, email address and profile picture."),
            t("Your answers, scores and study plan, the words you know, and your choices: test version, interview date, study time, state and language. Also your time zone, and how often you use the AI each day."),
            t("Your questions to the tutor and its answers."),
            t("The scores of your mock interviews. We don't save the recordings, or what you say about yourself."),
            t("Not your Form N-400. If you fill in your own form for the mock interview, the answers stay in your browser until you delete them there or delete your account in that browser. Anyone who uses the same browser could read them. The same goes for what you tick on the packing list."),
            t("Whether you have full access. We never see your card number."),
            t("How many people visit, which site or app they came from, and how many open the free diagnostic or the sign-up page. We only keep totals for each day, not who you are."),
            t("What you write to us, the review you send us, and the name of a group you pay for. If you join the waitlist, your email address and interview date."),
          ],
        },
        {
          title: t("USCIS and other government agencies"),
          text: [
            t("PassN400 is not part of the government. USCIS doesn't see your account, your answers or your scores. We would only give data to an agency or a court if the law forced us to."),
          ],
        },
        {
          title: t("Companies that work for us"),
          list: true,
          text: [
            t("Supabase stores the accounts and the data. Vercel runs the website."),
            t("Groq runs the AI. It gets your messages to the tutor and what you say or write in a mock interview. If you filled in your own form, it also gets what your form says about the question you are answering, and nothing else from it. To help you better, the tutor also gets your weak topics, missed questions, the days until your interview and, when a question needs it, your state."),
            t("Paddle takes the payments. It gets your name, email address and payment details, under its own privacy policy."),
            t("Google signs you in, if you choose that. Resend sends our emails: your reminders, if you turn them on, and what you write to us."),
            t("Your browser may send your voice to its own speech service when you say an answer in a practice test or in the free mock interview."),
          ],
        },
        {
          title: t("Cookies"),
          text: [
            t("We use cookies to keep you signed in and to remember your language. There are no advertising or tracking cookies. Paddle sets its own when you pay."),
          ],
        },
        {
          title: t("Groups"),
          text: [
            t("If you joined through a library, church or class, the person who runs the group sees how many places are taken. They don't see your name, your answers or your scores."),
          ],
        },
        {
          title: t("Delete or change your data"),
          text: [
            t("You can change your name in Settings. You can delete your account there too: that removes your answers, scores, messages to the tutor and review at once. Paddle keeps the record of your payment, because the law asks for it, and we keep the messages you sent us and the name of a group you paid for. Ask us if you want those deleted too."),
            t.rich("For a copy of your data, or any question about it, write to us on the {link}.", { link: contact }),
          ],
        },
        {
          title: t("Children"),
          text: [t("PassN400 is made for adults. It is not for children under 13.")],
        },
      ]}
    />
  );
}

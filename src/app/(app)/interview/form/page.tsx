import { MyFormEditor } from "@/components/interview/my-form-editor";
import { requireFullAccess } from "@/lib/billing/gate";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta("Your own form");

export default async function MyFormPage() {
  const t = await getT();
  const user = await requireFullAccess();
  return (
    <div className="flex max-w-[720px] flex-col gap-8">
      <div>
        <h1 className="text-title-1 text-foreground">{t("Your own form")}</h1>
        <p className="mt-2 text-body text-muted">
          {t("Copy your answers from the Form N-400 you sent, in English. Fill in only what you want to practice. The officer asks these questions in the mock interview and says when your answer is different.")}
        </p>
      </div>
      <section aria-labelledby="where" className="rounded-2xl bg-fill p-4 sm:p-6">
        <h2 id="where" className="text-title-3 text-foreground">{t("Where this is kept")}</h2>
        <ul className="mt-2 list-disc space-y-1 ps-5 text-body text-foreground">
          <li>{t("In this browser, on this device. We don't save it, and we never get the whole form.")}</li>
          <li>{t("When the officer asks one of these questions, your answer and what your form says about it go to our AI service (Groq) to be compared. Nothing else goes along.")}</li>
          <li>{t("Everyone who uses this browser could read it. On a shared computer, delete it when you are done.")}</li>
        </ul>
        <p className="mt-3 text-body text-muted">
          {t("Never write your A-Number, Social Security number or passport number here. The officer doesn't ask for them.")}
        </p>
      </section>
      <MyFormEditor userId={user.id} />
      <p className="text-small text-muted">
        {t("This is practice. It changes nothing on the form you sent to USCIS. If a true answer in the second part is yes, talk to an immigration lawyer or accredited representative before your interview.")}
      </p>
    </div>
  );
}

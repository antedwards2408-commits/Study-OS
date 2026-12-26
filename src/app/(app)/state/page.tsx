import { Meaning } from "@/components/exam/help-language";
import { StatePicker } from "@/components/settings/learner-choices";
import { requireFullAccess } from "@/lib/billing/gate";
import { questionId } from "@/lib/exam/civics";
import { LOCAL } from "@/lib/exam/local-answers";
import { getActiveTest } from "@/lib/exam/queries";
import { getOfficials } from "@/lib/gov/officials";
import { homeState } from "@/lib/gov/states";
import { getLearnerSettings } from "@/lib/learner/settings";
import { trustedClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { safeParseQuestion } from "@/lib/exam/schemas";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta("Your state");

const FIND_REPRESENTATIVE = "https://www.house.gov/representatives/find-your-representative";
const FIND_SENATORS = "https://www.senate.gov/senators/index.htm";
const FIND_GOVERNOR = "https://www.usa.gov/state-governor";

async function Out({ href, children }: { href: string; children: React.ReactNode }) {
  const t = await getT();
  return (
    <a href={href} target="_blank" rel="noreferrer" className="text-brand-text underline underline-offset-4">
      {children}
      <span className="sr-only">{" "}{t("(opens in a new tab)")}</span>
    </a>
  );
}

const Unknown = async ({ href, children }: { href: string; children: React.ReactNode }) => {
  const t = await getT();
  return (
  <p className="text-body text-muted">
    {t.rich("We can't look this up right now. {out}", { out: <Out href={href}>{children}</Out> })}
  </p>
);
};

export default async function StatePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const t = await getT();
  const [{ of }, user] = await Promise.all([searchParams, requireFullAccess()]);
  const supabase = await createClient();
  const [settings, test] = await Promise.all([getLearnerSettings(), getActiveTest(supabase, user.id)]);
  const state = homeState(typeof of === "string" ? of : null) ?? settings.state;

  const at = test.version === "2025" ? 0 : 1;
  const ids = Object.fromEntries(
    Object.entries(LOCAL).map(([kind, n]) => [kind, questionId(test.version, n[at])]),
  ) as Record<keyof typeof LOCAL, string>;
  const [officials, { data: rows }] = await Promise.all([
    state ? getOfficials(state.code) : null,
    trustedClient(supabase).from("questions").select("*").in("id", Object.values(ids)),
  ]);
  const questions = new Map(
    (rows ?? []).flatMap((row) => {
      const q = safeParseQuestion(row);
      return q.ok && q.question.type === "short_answer" ? [[q.question.id, q.question] as const] : [];
    }),
  );
  const note = (kind: keyof typeof LOCAL) => {
    const full = questions.get(ids[kind])?.answer.note;
    const text = full?.replace(/^Answers will vary\.\s*/, "");
    return full && text ? (
      <div className="text-body text-muted">
        <p lang="en">{text}</p>
        <Meaning text={full} className="mt-1" />
      </div>
    ) : null;
  };
  const big = "text-title-3 text-foreground";

  const answers =
    state && officials
      ? ([
          [
            "governor",
            state.kind === "district" ? (
              note("governor")
            ) : officials.governor ? (
              <p className={big}>{officials.governor.name}</p>
            ) : (
              <Unknown href={FIND_GOVERNOR}>{t("Find it on usa.gov")}</Unknown>
            ),
          ],
          [
            "senators",
            state.kind !== "state" ? (
              note("senators")
            ) : officials.senators?.length ? (
              <>
                <p className={big}>{officials.senators.map((s) => s.name).join(t(" or "))}</p>
                <p className="mt-1 text-small text-muted">{t("One name is enough.")}</p>
              </>
            ) : (
              <Unknown href={FIND_SENATORS}>{t("Find them on senate.gov")}</Unknown>
            ),
          ],
          [
            "representative",
            officials.representatives === null || officials.representatives.length === 0 ? (
              <Unknown href={FIND_REPRESENTATIVE}>{t("Find yours on house.gov")}</Unknown>
            ) : officials.representatives.length === 1 && officials.representatives[0].name ? (
              <>
                <p className={big}>{officials.representatives[0].name}</p>
                {state.kind !== "state" && <div className="mt-1">{note("representative")}</div>}
              </>
            ) : (
              <>
                <p className="text-body text-foreground">
                  {officials.representatives.length === 1
                    ? t("The seat is empty right now.")
                    : t("{name} has {representatives} of them, one for each district.", {
                      name: state.name,
                      representatives: officials.representatives.length,
                    })}{" "}
                  <Out href={FIND_REPRESENTATIVE}>{t("Find yours with your ZIP code on house.gov")}</Out>
                </p>
                <details className="mt-2">
                  <summary className="inline-flex min-h-11 cursor-pointer items-center text-small text-brand-text">
                    {t("Show all {representatives}", { representatives: officials.representatives.length })}
                  </summary>
                  <ul className="mt-2 grid gap-x-8 sm:grid-cols-2">
                    {officials.representatives.map((r) => (
                      <li key={r.district} className="flex gap-3 border-t border-border py-2 text-body">
                        <span className="w-12 shrink-0 font-mono text-small tabular-nums leading-6 text-muted">
                          {r.district}
                        </span>
                        {r.name || <span className="text-muted">{t("Empty right now")}</span>}
                      </li>
                    ))}
                  </ul>
                </details>
              </>
            ),
          ],
          ["capital", state.capital ? <p className={big}>{state.capital}</p> : note("capital")],
        ] as const)
      : null;

  return (
    <div className="flex max-w-[720px] flex-col gap-10">
      <div>
        <h1 className="text-title-1 text-foreground">{t("Your state")}</h1>
        <p className="mt-2 max-w-prose text-body text-muted">
          {t("Four civics questions have a different answer in every state. Pick yours to see what to say. We then check these questions for you in the question bank too.")}
        </p>
      </div>
      <StatePicker value={state?.code ?? null} />
      {answers && (
        <dl className="border-b border-border">
          {answers.map(([kind, answer]) => (
            <div key={kind} className="border-t border-border py-5">
              <dt className="mb-2">
                <span lang="en" className="block text-body text-muted">{questions.get(ids[kind])?.stem ?? kind}</span>
                <Meaning text={questions.get(ids[kind])?.stem ?? kind} source={false} />
              </dt>
              <dd>{answer}</dd>
            </div>
          ))}
        </dl>
      )}
      {answers && (
        <p className="max-w-prose text-small text-muted">
          {t("Names come from the U.S. Senate, the House of Representatives and the National Governors Association, and are looked up again every day. After an election, check once more right before your interview.")}
        </p>
      )}
    </div>
  );
}

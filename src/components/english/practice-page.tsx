import { redirect } from "next/navigation";
import { TextLink } from "@/components/ui/list";
import { getAccess } from "@/lib/billing/access";
import { FREE_SENTENCES } from "@/lib/exam/english-test";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { SentencePractice } from "./sentence-practice";

/** Body of the reading and the writing practice pages. */
export async function EnglishPracticePage({
  kind,
  title,
  intro,
  sentences,
}: {
  kind: "reading" | "writing";
  title: string;
  intro: string;
  sentences: readonly string[];
}) {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  const { isPaid } = await getAccess(await createClient(), user.id);
  return (
    <div className="flex max-w-[720px] flex-col gap-8">
      <div>
        <h1 className="text-title-1 text-foreground">{title}</h1>
        <p className="mt-2 max-w-prose text-body text-muted">{intro}</p>
      </div>
      <SentencePractice
        kind={kind}
        sentences={isPaid ? sentences : sentences.slice(0, FREE_SENTENCES)}
        total={sentences.length}
      />
      <TextLink href="/english">All about the English test</TextLink>
    </div>
  );
}

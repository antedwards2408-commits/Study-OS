"use client";

import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useT } from "@/components/i18n/lang-provider";
import { useMyForm } from "./my-form-store";

/** Leads to the learner's own form, and says how much of it is filled in. */
export function OwnFormCard({ userId }: { userId: string }) {
  const t = useT();
  const count = Object.keys(useMyForm(userId)).length;
  return (
    <Card className="flex max-w-[720px] flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
      <div>
        <h2 className="text-title-3 text-foreground">{t("An interview about your own form")}</h2>
        <p className="mt-1 text-body text-muted">
          {count > 0
            ? t("{count} answers from your Form N-400 are in this browser. The officer asks about them and says when your answer is different.", { count })
            : t("Fill in what you wrote on your Form N-400, such as your job, address, trips and marriage. The officer asks about it and says when your answer is different.")}
        </p>
      </div>
      <LinkButton href="/interview/form" variant="secondary" className="shrink-0">
        {count > 0 ? t("Change my form") : t("Fill in my form")}
      </LinkButton>
    </Card>
  );
}

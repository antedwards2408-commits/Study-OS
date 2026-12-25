"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { useT } from "@/components/i18n/lang-provider";
import { Button } from "@/components/ui/button";
import { joinGroup, type JoinState } from "@/lib/actions/groups";

export function JoinButton({ code }: { code: string }) {
  const t = useT();
  const [state, action, pending] = useActionState<JoinState>(() => joinGroup(code), { error: null });
  return (
    <form action={action} className="flex flex-col items-center gap-3">
      <Button type="submit" size="lg" disabled={pending}>
        {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {t("Join the group")}
      </Button>
      <p role="alert" className="min-h-5 max-w-md text-small text-danger">
        {state.error && t(state.error)}
      </p>
    </form>
  );
}

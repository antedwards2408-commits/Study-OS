"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { useT } from "@/components/i18n/lang-provider";

export function SignOutButton({ className }: { className?: string }) {
  const t = useT();
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleSignOut() {
    setLoading(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={loading}
      className={cn(
        "press text-small text-muted hover:text-foreground disabled:opacity-50",
        className,
      )}
    >
      {loading ? t("Signing out...") : t("Sign out")}
    </button>
  );
}

import { SignUp } from "@/components/auth/sign-up-form";
import { safeNext } from "@/lib/safe-next";
import { isGoogleEnabled } from "@/lib/supabase/auth-settings";
import { pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta(
  "Sign up",
  "Create a free PassN400 account and start preparing for the US citizenship civics test.",
);

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const [params, google] = await Promise.all([searchParams, isGoogleEnabled()]);
  return <SignUp next={safeNext(params.next)} google={google} />;
}

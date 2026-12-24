import type { Metadata } from "next";
import { SignUp } from "@/components/auth/sign-up-form";
import { safeNext } from "@/lib/safe-next";
import { isGoogleEnabled } from "@/lib/supabase/auth-settings";

export const metadata: Metadata = {
  title: "Sign up - StudyOS",
  description: "Create a free StudyOS account and start preparing for the US citizenship civics test.",
};

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const [params, google] = await Promise.all([searchParams, isGoogleEnabled()]);
  return <SignUp next={safeNext(params.next)} google={google} />;
}

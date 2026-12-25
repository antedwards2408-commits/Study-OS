import { redirect } from "next/navigation";
import { hasFullAccess } from "@/lib/billing/gate";

/** Where people land after signing in: their plan, or the free practice test. */
export default async function StartPage() {
  redirect((await hasFullAccess()) ? "/exam" : "/practice-tests");
}

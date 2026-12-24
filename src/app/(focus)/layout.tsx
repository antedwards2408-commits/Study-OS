import { HelpLanguageProvider } from "@/components/exam/help-language";
import { getLearnerSettings } from "@/lib/learner/settings";
import type { ReactNode } from "react";

/**
 * Full-screen shell for a running session: no sidebar, tabs or account bar.
 * `data-calm` switches hover movement off (motion.css).
 */
export default function FocusLayout({ children }: { children: ReactNode }) {
  return (
    <div data-calm className="flex min-h-dvh flex-col">
      <HelpLanguageProvider language={helpLanguage()}>{children}</HelpLanguageProvider>
    </div>
  );
}

/** Not awaited: questions show at once, and the Spanish button when the answer is there. */
const helpLanguage = () =>
  getLearnerSettings().then(
    (s) => s.language,
    () => "en" as const,
  );

import type { ReactNode } from "react";

/**
 * Full-screen shell for a running session: no sidebar, tabs or account bar.
 * `data-calm` switches hover movement off (motion.css).
 */
export default function FocusLayout({ children }: { children: ReactNode }) {
  return (
    <div data-calm className="flex min-h-dvh flex-col">
      {children}
    </div>
  );
}

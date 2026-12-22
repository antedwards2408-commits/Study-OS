import type { ReactNode } from "react";

/** Full-screen shell for a running session: no sidebar, tabs or account bar. */
export default function FocusLayout({ children }: { children: ReactNode }) {
  return <div className="flex min-h-dvh flex-col">{children}</div>;
}

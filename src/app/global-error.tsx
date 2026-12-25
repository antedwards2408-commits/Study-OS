"use client";

import "./globals.css";
import { LoadError } from "@/components/ui/load-error";

/** Last resort, when the root layout itself fails: it has to bring its own document and styles. */
export default function GlobalError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="en">
      <body className="bg-background text-foreground">
        <title>PassN400</title>
        <main className="page py-12">
          <LoadError title="Something went wrong" retry={retry} />
        </main>
      </body>
    </html>
  );
}

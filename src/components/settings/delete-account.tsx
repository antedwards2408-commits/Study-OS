"use client";

import { useId, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useT } from "@/components/i18n/lang-provider";
import { forgetPacked } from "@/components/guide/packed-store";
import { deleteMyForm } from "@/components/interview/my-form-store";
import { Button } from "@/components/ui/button";
import { deleteAccount } from "@/lib/actions/account";

/** `group`: this person paid for a group that is still open. */
export function DeleteAccount({ userId, paid, group }: { userId: string; paid: boolean; group: boolean }) {
  const t = useT();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const confirm = () =>
    start(async () => {
      setError(null);
      try {
        // On success the server sends the browser to /account-deleted.
        const result = await deleteAccount();
        if (result?.error) setError(result.error);
      } catch (err) {
        // A redirect also arrives as an error, and React has to see it.
        if (err && typeof err === "object" && "digest" in err) {
          // Not when it leads to the sign-in page: the account is still there then.
          if (String(err.digest).includes("/account-deleted")) {
            deleteMyForm(userId);
            forgetPacked(userId);
          }
          throw err;
        }
        setError("Network error. Check your connection and try again.");
      }
    });

  return (
    <>
      <Button
        type="button"
        variant="danger"
        size="sm"
        aria-haspopup="dialog"
        className="shrink-0"
        onClick={() => {
          setError(null);
          dialog.current?.showModal();
        }}
      >
        {t("Delete account")}
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-text`}
        className="sheet"
        onCancel={(event) => pending && event.preventDefault()}
        onClick={(event) => {
          // A click on the dialog element itself is a click outside its content.
          if (event.target === event.currentTarget && !pending) dialog.current?.close();
        }}
      >
        <div>
          <h2 id={`${id}-title`} className="text-title-2 text-foreground">
            {t("Delete your account?")}
          </h2>
          <div id={`${id}-text`} className="mt-2 space-y-3 text-body text-muted">
            <p>{t("This deletes your answers, scores, study plan and messages to the tutor. You can't undo it.")}</p>
            {group && <p>{t("You also lose the page with your group's link. The people in the group keep their access.")}</p>}
            {(paid || group) && (
              <p>
                {t.rich(paid ? "Your full access goes too. If you want your money back, {link} first." : "If you want your money back, {link} first.", {
                  link: (
                    <Link href="/contact?topic=refund" className="text-brand-text underline underline-offset-4">
                      {t("ask for a refund")}
                    </Link>
                  ),
                })}
              </p>
            )}
          </div>
          <p role="alert" className="mt-4 min-h-5 text-small text-danger">
            {error && t(error)}
          </p>
          <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" disabled={pending} onClick={() => dialog.current?.close()}>
              {t("Keep my account")}
            </Button>
            <Button type="button" variant="danger" disabled={pending} onClick={confirm}>
              {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              {pending ? t("Deleting…") : t("Delete for good")}
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}

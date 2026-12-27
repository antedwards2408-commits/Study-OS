"use client";

import { Check, X } from "lucide-react";
import { useT } from "@/components/i18n/lang-provider";
import { cn } from "@/lib/utils";

/** The paper with a question's official number, beside the question. */
export function Ticket({ number, className }: { number: number; className?: string }) {
  const t = useT();
  return (
    <p
      className={cn(
        "torn-small grid h-16 w-13 shrink-0 place-items-center bg-ticket-yellow pb-1 font-name text-ticket-cross lining-nums select-none",
        number > 99 ? "text-xl" : "text-2xl",
        className,
      )}
    >
      <span className="sr-only">{t("Official question {n}", { n: number })}</span>
      <span aria-hidden>{number}</span>
    </p>
  );
}

/** A used ticket: right or missed. Without `right` the question is still open. */
export function TicketStub({ number, right }: { number: number; right?: boolean }) {
  const t = useT();
  const Icon = right ? Check : X;
  return (
    <li
      className={cn(
        "relative grid h-10 w-13 place-items-center rounded-[2px] font-name text-xl text-ink lining-nums",
        right === undefined ? "bg-ticket-paper" : right ? "bg-ticket-right" : "bg-ticket-wrong",
      )}
    >
      <span className="sr-only">
        {t(right === undefined ? "Ticket {n}" : right ? "Ticket {n}, right" : "Ticket {n}, missed", { n: number })}
      </span>
      <span aria-hidden>{number}</span>
      {right !== undefined && (
        <Icon
          className={cn(
            "absolute -end-1.5 -top-1.5 h-5 w-5 rounded-full p-0.5 text-paper",
            right ? "bg-ticket-check" : "bg-ticket-cross",
          )}
          strokeWidth={3}
          aria-hidden
        />
      )}
    </li>
  );
}

/** All tickets of a finished test, in the order they were asked. */
export function TicketRow({ tickets }: { tickets: { number: number; right: boolean }[] }) {
  return (
    <ol className="flex flex-wrap gap-x-2.5 gap-y-3">
      {tickets.map((ticket) => (
        <TicketStub key={ticket.number} {...ticket} />
      ))}
    </ol>
  );
}

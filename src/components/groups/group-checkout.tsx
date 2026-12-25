"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { CheckoutMessage, useCheckout } from "@/components/billing/use-checkout";
import { useT } from "@/components/i18n/lang-provider";
import { Button } from "@/components/ui/button";
import { inputBorder, inputClass } from "@/components/ui/field";
import { FULL_ACCESS, GROUP } from "@/lib/billing/pricing";
import { cn } from "@/lib/utils";

/** Name, number of places, the total, and on to the checkout. */
export function GroupCheckout({ initialName, initialPlaces }: { initialName: string; initialPlaces: number }) {
  const t = useT();
  const id = useId();
  const { status, start } = useCheckout();
  const [name, setName] = useState(initialName);
  const [places, setPlaces] = useState(String(initialPlaces));
  const [checked, setChecked] = useState(false);

  const count = /^\d+$/.test(places.trim()) ? Number(places) : NaN;
  const nameOk = name.trim().length > 0;
  const placesOk = count >= GROUP.minPlaces && count <= GROUP.maxPlaces;
  const loading = status.kind === "loading";

  function submit(event: FormEvent) {
    event.preventDefault();
    setChecked(true);
    if (!nameOk) return document.getElementById(`${id}-name`)?.focus();
    if (!placesOk) return document.getElementById(`${id}-places`)?.focus();
    // Kept in the address, so the form is still filled in after signing up.
    const back = new URLSearchParams({ name: name.trim(), places: String(count) });
    void start(`/groups?${back}`, { name: name.trim(), places: count });
  }

  const label = "mb-2 block text-small font-medium text-foreground";
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <div>
        <label htmlFor={`${id}-name`} className={label}>
          {t("Name of your group")}
        </label>
        <input
          id={`${id}-name`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={GROUP.maxName}
          autoComplete="organization"
          dir="auto"
          aria-invalid={(checked && !nameOk) || undefined}
          aria-describedby={`${id}-name-help`}
          className={cn(inputClass, inputBorder(checked && !nameOk))}
        />
        <p id={`${id}-name-help`} className={cn("mt-2 text-small", checked && !nameOk ? "text-danger" : "text-muted")}>
          {checked && !nameOk ? t("Give your group a name.") : t("People see it when they open your link.")}
        </p>
      </div>
      <div>
        <label htmlFor={`${id}-places`} className={label}>
          {t("Number of people")}
        </label>
        <input
          id={`${id}-places`}
          value={places}
          onChange={(e) => setPlaces(e.target.value)}
          inputMode="numeric"
          dir="ltr"
          aria-invalid={(checked && !placesOk) || undefined}
          aria-describedby={`${id}-places-help`}
          className={cn(inputClass, inputBorder(checked && !placesOk), "max-w-32 font-mono tabular-nums")}
        />
        <p id={`${id}-places-help`} className={cn("mt-2 text-small", checked && !placesOk ? "text-danger" : "text-muted")}>
          {t("From {min} to {max}. For more, write to us.", { min: GROUP.minPlaces, max: GROUP.maxPlaces })}
        </p>
      </div>
      <div className="flex items-baseline justify-between gap-4 border-t border-border pt-6">
        <span className="text-body text-muted">{t("${usd} a person, once", { usd: FULL_ACCESS.usd })}</span>
        <output htmlFor={`${id}-places`} className="font-mono text-metric tabular-nums text-foreground">
          ${placesOk ? count * FULL_ACCESS.usd : 0}
        </output>
      </div>
      <div>
        <Button type="submit" size="lg" className="w-full" aria-disabled={loading} aria-busy={loading}>
          {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {t("Pay for the group")}
        </Button>
        <CheckoutMessage status={status} soon="Payments are launching soon. Write to us and we'll set up your group." className="mt-3" />
        <p className="mt-3 text-small text-muted">
          {t("Taxes may apply at checkout. Not satisfied? You get a full refund.")}{" "}
          <Link href="/contact?topic=group" className="text-brand-text underline underline-offset-4">
            {t("Ask us about groups")}
          </Link>
        </p>
      </div>
    </form>
  );
}

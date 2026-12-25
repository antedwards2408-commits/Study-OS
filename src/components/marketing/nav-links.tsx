"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type PointerEvent } from "react";
import { cn } from "@/lib/utils";
import { useT } from "@/components/i18n/lang-provider";

interface Highlight {
  left: number;
  width: number;
  shown: boolean;
  /** Slide from the previous link, rather than fading in on this one. */
  slide: boolean;
}

/** Header links with one highlight that follows the pointer from link to link. */
export function NavLinks({
  items,
  linkClass,
}: {
  items: { href: string; label: string }[];
  linkClass: string;
}) {
  const t = useT();
  const pathname = usePathname();
  const [mark, setMark] = useState<Highlight>({ left: 0, width: 0, shown: false, slide: false });

  function follow(event: PointerEvent<HTMLAnchorElement>) {
    if (event.pointerType !== "mouse") return;
    const { offsetLeft: left, offsetWidth: width } = event.currentTarget;
    setMark((previous) => ({ left, width, shown: true, slide: previous.shown }));
  }

  return (
    <nav
      aria-label={t("Main")}
      className={cn("relative hidden items-center", t.lang === "es" ? "xl:flex" : "lg:flex")}
      onPointerLeave={() => setMark((previous) => ({ ...previous, shown: false }))}
    >
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute left-0 h-8 rounded-full bg-fill ease-out",
          mark.slide
            ? "transition-[transform,width,opacity] duration-240 motion-reduce:transition-none"
            : "transition-opacity duration-(--dur-fast)",
          mark.shown ? "opacity-100" : "opacity-0",
        )}
        style={{ width: mark.width, transform: `translateX(${mark.left}px)` }}
      />
      {items.map((item) => {
        const current = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={current ? "page" : undefined}
            onPointerEnter={follow}
            className={cn(linkClass, "relative aria-[current=page]:text-brand-text")}
          >
            {t(item.label)}
          </Link>
        );
      })}
    </nav>
  );
}

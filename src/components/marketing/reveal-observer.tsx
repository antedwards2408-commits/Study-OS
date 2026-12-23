"use client";

import { useEffect } from "react";

const STAGGER_MS = 70;

/**
 * Marks `[data-reveal]` and `[data-play]` elements `.is-visible` once, when they
 * are scrolled to. The motion itself is in `src/app/motion.css`.
 */
export function RevealObserver() {
  useEffect(() => {
    const observe = (selector: string, options: IntersectionObserverInit) => {
      const observer = new IntersectionObserver((entries) => {
        // Siblings that arrive together follow each other; one arriving alone never waits.
        const arrived = new Map<Element | null, number>();
        for (const { target, isIntersecting, boundingClientRect } of entries) {
          // Already scrolled past, e.g. after a reload halfway down the page.
          const passed = boundingClientRect.bottom < 0;
          if (!isIntersecting && !passed) continue;
          const position = arrived.get(target.parentElement) ?? 0;
          arrived.set(target.parentElement, position + 1);
          if (position > 0 && !passed && target.hasAttribute("data-reveal")) {
            (target as HTMLElement).style.setProperty("--at", `${position * STAGGER_MS}ms`);
          }
          target.classList.add("is-visible");
          observer.unobserve(target);
        }
      }, options);
      document.querySelectorAll(selector).forEach((el) => observer.observe(el));
      return observer;
    };

    const observers = [
      observe("[data-reveal]", { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }),
      // Demonstrations wait until they can actually be watched.
      observe("[data-play]", { rootMargin: "0px 0px -12% 0px", threshold: 0.6 }),
    ];
    return () => observers.forEach((observer) => observer.disconnect());
  }, []);

  return null;
}

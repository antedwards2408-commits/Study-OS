"use client";

import { useEffect } from "react";

/*
  Landing-page motion system. No animation libraries:
  - Elements marked `data-reveal` fade/slide in once when they scroll into
    view (one shared IntersectionObserver).
  - Only `transform` and `opacity` are animated, so everything stays on the
    compositor.
  - prefers-reduced-motion and no-JS both fall back to fully visible, static
    content.
*/
const MOTION_CSS = `
[data-reveal] {
  opacity: 0;
  transform: translateY(16px);
  transition:
    opacity var(--dur-reveal) var(--ease-out),
    transform var(--dur-reveal) var(--ease-out);
}
[data-reveal].is-visible {
  opacity: 1;
  transform: none;
}
@media (scripting: none) {
  [data-reveal] { opacity: 1; transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  [data-reveal] { opacity: 1; transform: none; transition: none; }
}
`;

export function MotionStyles() {
  return (
    <style href="studyos-marketing-motion" precedence="default">
      {MOTION_CSS}
    </style>
  );
}

/** Observes every `[data-reveal]` element on the page and reveals it once. */
export function RevealObserver() {
  useEffect(() => {
    const elements = Array.from(
      document.querySelectorAll<HTMLElement>("[data-reveal]"),
    );
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || typeof IntersectionObserver === "undefined") {
      elements.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return null;
}

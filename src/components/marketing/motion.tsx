"use client";

import { useEffect } from "react";

/*
  Landing-page motion system. No animation libraries:
  - Elements marked `data-reveal` fade/slide in once when they scroll into
    view (one shared IntersectionObserver). `--reveal-delay` staggers them.
  - Only `transform` and `opacity` are animated, so everything stays on the
    compositor.
  - prefers-reduced-motion and no-JS both fall back to fully visible, static
    content.
*/
const MOTION_CSS = `
[data-reveal] {
  opacity: 0;
  transform: translate3d(0, 28px, 0) scale(0.985);
  transition:
    opacity 700ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 900ms cubic-bezier(0.22, 1, 0.36, 1);
  transition-delay: var(--reveal-delay, 0ms);
}
[data-reveal].is-visible {
  opacity: 1;
  transform: none;
}
@keyframes so-drift-a {
  0%, 100% { transform: translate3d(-6%, -4%, 0) scale(1); }
  50% { transform: translate3d(6%, 4%, 0) scale(1.12); }
}
@keyframes so-drift-b {
  0%, 100% { transform: translate3d(5%, 3%, 0) scale(1.08); }
  50% { transform: translate3d(-5%, -5%, 0) scale(0.95); }
}
@keyframes so-float {
  0%, 100% { transform: translate3d(0, 0, 0); }
  50% { transform: translate3d(0, -10px, 0); }
}
@keyframes so-enter {
  from { opacity: 0; transform: translate3d(0, 32px, 0) rotateX(8deg); }
  to { opacity: 1; transform: none; }
}
@keyframes so-ping {
  0% { transform: scale(1); opacity: 0.7; }
  80%, 100% { transform: scale(2.6); opacity: 0; }
}
@keyframes so-sweep {
  0% { transform: translate3d(-120%, 0, 0); }
  60%, 100% { transform: translate3d(320%, 0, 0); }
}
.so-drift-a { animation: so-drift-a 18s ease-in-out infinite; }
.so-drift-b { animation: so-drift-b 22s ease-in-out infinite; }
.so-float { animation: so-float 7s ease-in-out infinite; }
.so-enter { animation: so-enter 1000ms cubic-bezier(0.22, 1, 0.36, 1) 150ms both; }
.so-ping { animation: so-ping 2.2s cubic-bezier(0, 0, 0.2, 1) infinite; }
.so-sweep { animation: so-sweep 3.6s ease-in-out infinite; }
@media (scripting: none) {
  [data-reveal] { opacity: 1; transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  [data-reveal] { opacity: 1; transform: none; transition: none; }
  .so-drift-a, .so-drift-b, .so-float, .so-enter, .so-ping, .so-sweep {
    animation: none !important;
  }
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

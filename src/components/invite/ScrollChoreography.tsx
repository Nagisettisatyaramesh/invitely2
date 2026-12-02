"use client";
import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// Adds multi-layer scroll parallax, a self-drawing ceremony timeline thread, and staggered
// ceremony card reveals inside the live invitation using GSAP ScrollTrigger.
export function ScrollChoreography({ children, active = true }: { children: React.ReactNode; active?: boolean }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active || !root.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>("[data-inv-parallax]").forEach((el) => {
        gsap.to(el, {
          yPercent: -8,
          ease: "none",
          scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: 0.6 },
        });
      });

      gsap.utils.toArray<HTMLElement>("[data-inv-timeline-line]").forEach((line) => {
        gsap.fromTo(
          line,
          { scaleY: 0, transformOrigin: "top center" },
          {
            scaleY: 1,
            ease: "none",
            scrollTrigger: { trigger: line.parentElement ?? line, start: "top 75%", end: "bottom 75%", scrub: 0.5 },
          },
        );
      });

      gsap.utils.toArray<HTMLElement>("[data-inv-card]").forEach((card, i) => {
        gsap.from(card, {
          y: 26,
          opacity: 0,
          duration: 0.75,
          delay: (i % 3) * 0.08,
          ease: "power3.out",
          scrollTrigger: { trigger: card, start: "top 88%", once: true },
        });
      });
    }, root);

    return () => ctx.revert();
  }, [active]);

  return <div ref={root}>{children}</div>;
}

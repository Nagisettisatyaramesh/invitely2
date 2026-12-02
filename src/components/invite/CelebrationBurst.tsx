"use client";

import { useEffect, useRef } from "react";

export function CelebrationBurst() {
  const layer = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = layer.current;
    if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let inactive = false;
    let reset: (() => void) | undefined;
    void import("canvas-confetti").then(({ default: confetti }) => {
      if (inactive) return;
      const burst = confetti.create(canvas, { resize: true, disableForReducedMotion: true });
      reset = burst.reset;
      return burst({
        particleCount: 27, spread: 54, startVelocity: 16, gravity: .68,
        ticks: 95, scalar: .66, origin: { x: .5, y: .57 },
        colors: ["#c08538", "#f3cd75", "#a34d50", "#f8e7ca"],
      });
    }).catch(() => undefined);
    return () => { inactive = true; reset?.(); };
  }, []);

  return <canvas ref={layer} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 h-full w-full" />;
}

"use client";
import { useEffect, useRef } from "react";

type Petal = {
  x: number;
  y: number;
  size: number;
  speedY: number;
  driftX: number;
  phase: number;
  phaseSpeed: number;
  rot: number;
  rotSpeed: number;
  opacity: number;
  color: string;
  img: number;
};

type Props = {
  accent?: string;
  count?: number;
  // Painted petal images to drop instead of drawn shapes.
  sprites?: string[];
  // Fill the parent element rather than the window.
  contained?: boolean;
};

// Lightweight 60 FPS ambient drifting marigold, jasmine, and gold petals.
// Automatically pauses when the tab is hidden and disables under prefers-reduced-motion.
export function PetalsCanvas({ accent = "#d4af37", count = 18, sprites, contained }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const palette = [accent, "#e8a547", "#f6e7c8", "#d98e73", "#fff8ea"];
    const images = (sprites ?? []).map((src) => {
      const img = new Image();
      img.src = src;
      return img;
    });
    const box = () => (contained && canvas.parentElement ? canvas.parentElement.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight });
    let w = box().width;
    let h = box().height;
    let raf = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ({ width: w, height: h } = box());
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const makePetal = (randomY: boolean): Petal => ({
      x: Math.random() * w,
      y: randomY ? Math.random() * h : -20 - Math.random() * 60,
      size: images.length ? 11 + Math.random() * 9 : 6 + Math.random() * 7,
      speedY: 0.35 + Math.random() * 0.55,
      driftX: 0.25 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      phaseSpeed: 0.012 + Math.random() * 0.016,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.018,
      opacity: images.length ? 0.75 + Math.random() * 0.25 : 0.22 + Math.random() * 0.3,
      color: palette[Math.floor(Math.random() * palette.length)],
      img: images.length ? Math.floor(Math.random() * images.length) : -1,
    });

    const petals: Petal[] = Array.from({ length: count }, () => {
      const p = makePetal(!images.length);
      // Painted petals are already drifting through the top of the scene as it opens, with more
      // following from above, rather than an empty sky for the first seconds.
      if (images.length) p.y = h * (Math.random() * 0.9 - 0.45);
      return p;
    });

    const draw = () => {
      if (document.hidden) {
        raf = window.requestAnimationFrame(draw);
        return;
      }
      ctx.clearRect(0, 0, w, h);
      for (const p of petals) {
        p.phase += p.phaseSpeed;
        p.y += p.speedY;
        p.x += Math.sin(p.phase) * p.driftX;
        p.rot += p.rotSpeed;

        if (p.y > h + 24) {
          Object.assign(p, makePetal(false));
        }

        const tumble = 0.45 + 0.55 * Math.abs(Math.cos(p.phase));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, tumble);
        ctx.globalAlpha = p.opacity;
        const sprite = p.img >= 0 ? images[p.img] : null;
        if (sprite) {
          // A painted petal that has not loaded (or failed) is simply not drawn yet.
          if (sprite.complete && sprite.naturalWidth) ctx.drawImage(sprite, -p.size, -p.size, p.size * 2, p.size * 2);
          ctx.restore();
          continue;
        }
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.bezierCurveTo(p.size * 0.85, -p.size * 0.5, p.size * 0.75, p.size * 0.65, 0, p.size);
        ctx.bezierCurveTo(-p.size * 0.75, p.size * 0.65, -p.size * 0.85, -p.size * 0.5, 0, -p.size);
        ctx.fill();
        ctx.restore();
      }
      raf = window.requestAnimationFrame(draw);
    };

    raf = window.requestAnimationFrame(draw);
    window.addEventListener("resize", resize, { passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accent, count, contained, sprites?.join()]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none ${contained ? "absolute" : "fixed"} inset-0 z-[15]`}
    />
  );
}

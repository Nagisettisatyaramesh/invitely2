// Tasteful gold, marigold, and ivory celebration bursts powered by canvas-confetti.
// Automatically respects prefers-reduced-motion and is safe to call on SSR/client.
import confetti from "canvas-confetti";

const DEFAULT_PALETTE = ["#d4af37", "#e89c31", "#f6e7c1", "#c86d51", "#fff9ed"];

function reducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function burstCelebration(colors: string[] = DEFAULT_PALETTE) {
  if (typeof window === "undefined" || reducedMotion()) return;
  const base = {
    particleCount: 38,
    spread: 68,
    startVelocity: 34,
    gravity: 0.85,
    ticks: 190,
    scalar: 0.9,
    colors,
    disableForReducedMotion: true,
    zIndex: 90,
  };
  confetti({ ...base, angle: 62, origin: { x: 0.12, y: 0.68 } });
  confetti({ ...base, angle: 118, origin: { x: 0.88, y: 0.68 } });
}

export function burstRsvp(colors: string[] = DEFAULT_PALETTE) {
  if (typeof window === "undefined" || reducedMotion()) return;
  confetti({
    particleCount: 55,
    spread: 76,
    startVelocity: 36,
    gravity: 0.88,
    ticks: 200,
    scalar: 0.92,
    origin: { x: 0.5, y: 0.66 },
    colors,
    disableForReducedMotion: true,
    zIndex: 90,
  });
}

// The celebration as an invitation opens, themed to the opening: marigold and gold for a
// wedding seal, hearts for a love letter, golden embers rising from a lamp, gold stars from a
// royal scroll, paper confetti for a trip, and party colours for a gift or a birthday.
export type OpeningBurst = "wedding" | "hearts" | "embers" | "stars" | "travel" | "party" | "petals";

export function burstOpening(kind: OpeningBurst, origin: { x: number; y: number } = { x: 0.5, y: 0.55 }) {
  if (typeof window === "undefined" || reducedMotion()) return;
  const base = { origin, disableForReducedMotion: true, zIndex: 90 } as const;
  switch (kind) {
    case "wedding":
      confetti({ ...base, particleCount: 60, spread: 80, startVelocity: 30, gravity: .7, ticks: 220, scalar: 1.05, colors: ["#f2a922", "#e86a1c", "#d4af37", "#c2405a", "#fff4dc"], shapes: ["circle", "square"] });
      break;
    case "hearts": {
      const heart = confetti.shapeFromText({ text: "❤", scalar: 2 });
      confetti({ ...base, particleCount: 26, spread: 75, startVelocity: 28, gravity: .55, ticks: 230, scalar: 2, shapes: [heart], colors: ["#e8466e", "#f27ea0", "#c81d4f"] });
      confetti({ ...base, particleCount: 30, spread: 90, startVelocity: 24, gravity: .7, ticks: 180, scalar: .8, colors: ["#f9c6d4", "#ffffff", "#e8466e"] });
      break;
    }
    case "embers":
      // Sparks drift up from the flame and fade, rather than falling like confetti.
      confetti({ ...base, particleCount: 70, angle: 90, spread: 55, startVelocity: 26, gravity: -.12, drift: 0, decay: .91, ticks: 140, scalar: .55, shapes: ["circle"], colors: ["#ffd76a", "#ffb43b", "#fff1b8", "#f08a24"] });
      confetti({ ...base, particleCount: 30, angle: 90, spread: 90, startVelocity: 14, gravity: -.05, decay: .93, ticks: 160, scalar: .4, shapes: ["circle"], colors: ["#fff6d8", "#ffcf5c"] });
      break;
    case "petals":
      // Soft pink petals drifting out of the bloom.
      confetti({ ...base, particleCount: 46, spread: 110, startVelocity: 22, gravity: .45, drift: .3, ticks: 260, scalar: 1.15, shapes: ["circle"], colors: ["#f7a1b5", "#f9c3cf", "#ee7f9c", "#fde2e8", "#f6d36b"] });
      break;
    case "stars":
      confetti({ ...base, particleCount: 45, spread: 100, startVelocity: 28, gravity: .6, ticks: 220, scalar: 1.1, shapes: ["star"], colors: ["#d4af37", "#f4d77a", "#b8860b", "#fff3c4"] });
      break;
    case "travel":
      confetti({ ...base, particleCount: 55, spread: 85, startVelocity: 32, gravity: .8, ticks: 200, scalar: .95, shapes: ["square"], colors: ["#2b6cb0", "#f28c28", "#f6e7c8", "#3fa7a0", "#ffffff"] });
      break;
    case "party":
      confetti({ ...base, particleCount: 70, spread: 90, startVelocity: 34, gravity: .85, ticks: 200, colors: ["#ef476f", "#ffd166", "#06d6a0", "#118ab2", "#ff9f1c"] });
      break;
  }
}

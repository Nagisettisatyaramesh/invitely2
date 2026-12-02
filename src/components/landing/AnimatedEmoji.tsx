"use client";
import { useEffect, useRef } from "react";

type Player = {
  goToAndStop: (frame: number, isFrame?: boolean) => void;
  goToAndPlay: (frame: number, isFrame?: boolean) => void;
  isPaused: boolean;
  destroy: () => void;
  addEventListener: (name: "complete", cb: () => void) => void;
};

// One of Google's animated Noto emoji (CC BY 4.0, credited in the footer), resting on a still
// frame (`rest`, the first by default; the cake starts empty, so it rests on lit candles and
// returns there after playing). It plays one loop each time `play` changes, which the opening tabs bump on
// hover and on selection. The player and the animation load only once the icon is near the
// screen, and never play with Reduce Motion on.
export function AnimatedEmoji({ src, play, rest = 0, size = 26, onDone }: { src: string; play: number; rest?: number; size?: number; onDone?: () => void }) {
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; }, [onDone]);
  const box = useRef<HTMLSpanElement>(null);
  const player = useRef<Player | null>(null);
  const first = useRef(true);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let cancelled = false;
    const load = async () => {
      const [{ default: lottie }, data] = await Promise.all([
        import("lottie-web/build/player/lottie_light"),
        fetch(src).then((r) => r.json()),
      ]);
      if (cancelled || !box.current) return;
      const anim = lottie.loadAnimation({ container: box.current, renderer: "svg", loop: false, autoplay: false, animationData: data });
      const p = anim as unknown as Player;
      p.goToAndStop(rest, true);
      p.addEventListener("complete", () => {
        p.goToAndStop(rest, true);
        done.current?.();
      });
      player.current = p;
    };
    const seen = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        seen.disconnect();
        void load().catch(() => {});
      }
    }, { rootMargin: "300px" });
    seen.observe(el);
    return () => {
      cancelled = true;
      seen.disconnect();
      player.current?.destroy();
      player.current = null;
    };
  }, [src, rest]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const anim = player.current;
    if (!anim || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      done.current?.();
      return;
    }
    if (!anim.isPaused) return; // already playing: its own end will report
    anim.goToAndPlay(0, true);
  }, [play]);

  return <span ref={box} aria-hidden="true" style={{ display: "inline-block", width: size, height: size, flex: "none" }} />;
}

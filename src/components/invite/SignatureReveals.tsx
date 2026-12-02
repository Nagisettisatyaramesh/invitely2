"use client";
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Flame, Gift, ScrollText, Sparkles, Ticket } from "lucide-react";
import { burstCelebration } from "@/lib/celebrate";

export type SignatureRevealKind = "doors" | "ticket" | "lamp" | "scroll" | "gift" | "birthday";

type Props = {
  kind: SignatureRevealKind;
  artworkSrc: string;
  seal: string;
  title: string;
  dateLine: string;
  invitedLabel: string;
  hint: string;
  onOpen: () => void;
  onDissolve?: () => void;
  onDone: () => void;
};

// Anti-slop interactive reveals: real painted artwork + textured paper/brass lighting
// animated with motion/react 3D spring physics and canvas-confetti bursts.
export function SignatureReveal({
  kind,
  artworkSrc,
  seal,
  title,
  dateLine,
  invitedLabel,
  hint,
  onOpen,
  onDissolve,
  onDone,
}: Props) {
  const [opening, setOpening] = useState(false);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  const trigger = () => {
    if (opening) return;
    setOpening(true);
    onOpen();
    if (kind === "doors" || kind === "gift" || kind === "birthday") {
      burstCelebration();
    }
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dissolveAt = reduced ? 0 : kind === "doors" ? 620 : 520;
    const doneAt = reduced ? 0 : kind === "doors" ? 1350 : 1050;
    timers.current.push(
      window.setTimeout(() => onDissolve?.(), dissolveAt),
      window.setTimeout(() => onDone(), doneAt),
    );
  };

  if (kind === "doors") {
    return (
      <motion.div
        className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
        style={{ perspective: "1600px", background: "#14100d" }}
        animate={{ opacity: opening ? 0 : 1 }}
        transition={{ duration: 0.55, delay: opening ? 0.72 : 0, ease: "easeInOut" }}
      >
        {/* Warm golden light blooming behind the doors as they part */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: "radial-gradient(circle at 50% 50%, rgba(255, 224, 152, 0.85) 0%, rgba(212, 165, 84, 0.35) 38%, transparent 72%)",
          }}
          initial={{ opacity: 0, scale: 0.6 }}
          animate={opening ? { opacity: 1, scale: 1.35 } : { opacity: 0.15, scale: 0.8 }}
          transition={{ duration: 0.85, ease: "easeOut" }}
        />

        {/* Left carved door */}
        <motion.div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-1/2 overflow-hidden border-r border-[#d4af37]/50 shadow-2xl"
          style={{
            transformOrigin: "left center",
            transformStyle: "preserve-3d",
            backgroundImage: `linear-gradient(180deg, rgba(20,14,10,0.42), rgba(20,14,10,0.58)), url("${artworkSrc}")`,
            backgroundSize: "200% 100%",
            backgroundPosition: "left center",
          }}
          animate={opening ? { rotateY: -108, opacity: 0.9 } : { rotateY: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 52, damping: 14, mass: 1.1 }}
        />

        {/* Right carved door */}
        <motion.div
          aria-hidden="true"
          className="absolute inset-y-0 right-0 w-1/2 overflow-hidden border-l border-[#d4af37]/50 shadow-2xl"
          style={{
            transformOrigin: "right center",
            transformStyle: "preserve-3d",
            backgroundImage: `linear-gradient(180deg, rgba(20,14,10,0.42), rgba(20,14,10,0.58)), url("${artworkSrc}")`,
            backgroundSize: "200% 100%",
            backgroundPosition: "right center",
          }}
          animate={opening ? { rotateY: 108, opacity: 0.9 } : { rotateY: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 52, damping: 14, mass: 1.1 }}
        />

        {/* Center medallion & invitation title */}
        <motion.div
          className="relative z-10 flex max-w-md flex-col items-center gap-4 px-6 text-center"
          style={{ color: "#fff8eb" }}
          animate={opening ? { opacity: 0, scale: 0.92 } : { opacity: 1, scale: 1 }}
          transition={{ duration: 0.35 }}
        >
          <p className="text-[0.68rem] uppercase tracking-[0.3em] text-[#e7cf9a]">{invitedLabel}</p>
          <h2 className="display text-[clamp(2.2rem,8vw,3.6rem)] font-normal italic leading-tight drop-shadow">
            {title}
          </h2>
          {dateLine && <p className="text-sm tracking-[0.18em] text-[#f3e5c6]/90">{dateLine}</p>}
          <motion.button
            tabIndex={0}
            type="button"
            data-invite-opening
            onClick={trigger}
            disabled={opening}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.95 }}
            aria-label={`Open invitation: ${title}`}
            className="mt-4 flex h-24 w-24 cursor-pointer items-center justify-center rounded-full border-2 border-[#e6c982] text-sm font-semibold tracking-[0.14em] text-[#2a1c11] shadow-[0_14px_38px_rgba(0,0,0,0.55),inset_0_2px_8px_rgba(255,255,255,0.65)]"
            style={{
              background: "radial-gradient(circle at 35% 30%, #f7e4b4 0%, #cfa453 58%, #8f6823 100%)",
            }}
          >
            <span>{seal || "OPEN"}</span>
          </motion.button>
          <p className="mt-2 text-xs tracking-[0.16em] text-[#f3e5c6]/80">{hint || "Tap the seal to open the doors"}</p>
        </motion.div>
      </motion.div>
    );
  }

  // Shared tactile backdrop using the template's real painted artwork
  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden px-5 text-center"
      style={{
        backgroundImage: `linear-gradient(180deg, rgba(22,16,12,0.56), rgba(22,16,12,0.72)), url("${artworkSrc}")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        color: "#fff8eb",
      }}
      animate={{ opacity: opening ? 0 : 1 }}
      transition={{ duration: 0.45, delay: opening ? 0.55 : 0 }}
    >
      <p className="mb-3 text-[0.68rem] uppercase tracking-[0.3em] text-[#e7cf9a]">{invitedLabel}</p>
      <h2 className="display mb-6 max-w-md text-[clamp(2rem,7vw,3.1rem)] font-normal italic leading-tight drop-shadow">
        {title}
      </h2>

      {kind === "ticket" && (
        <button
          type="button"
          data-invite-opening
          onClick={trigger}
          disabled={opening}
          aria-label={`Tear ticket to open: ${title}`}
          className="group relative flex w-full max-w-[340px] cursor-pointer items-stretch text-left outline-none"
        >
          <motion.div
            className="flex flex-1 flex-col justify-between rounded-l-2xl border border-[#d6b77d]/60 bg-[#fdf7ea] p-5 text-[#2d2118] shadow-2xl"
            animate={opening ? { x: -24, y: -16, opacity: 0.9 } : { x: 0, y: 0 }}
            transition={{ type: "spring", stiffness: 120, damping: 16 }}
          >
            <span className="text-[0.62rem] font-semibold uppercase tracking-[0.24em] text-[#8d6b38]">Boarding Pass</span>
            <strong className="display mt-2 text-2xl italic">{title}</strong>
            <span className="mt-3 text-xs text-[#675748]">{dateLine || "Tap to tear & enter"}</span>
          </motion.div>
          <motion.div
            className="flex w-20 flex-col items-center justify-center gap-2 rounded-r-2xl border border-l-2 border-dashed border-[#c7a161] bg-[#f4e6ca] p-3 text-[#6f4f1d] shadow-2xl"
            animate={opening ? { x: 96, y: 24, rotate: 16, opacity: 0 } : { x: 0, y: 0, rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 130, damping: 14 }}
          >
            <Ticket size={22} strokeWidth={1.6} />
            <span className="text-[0.6rem] font-bold uppercase tracking-[0.18em]">Tear</span>
          </motion.div>
        </button>
      )}

      {kind === "lamp" && (
        <div className="relative flex flex-col items-center">
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-24 rounded-full"
            style={{ background: "radial-gradient(circle, rgba(255,214,112,0.8) 0%, rgba(235,148,46,0.28) 45%, transparent 72%)" }}
            initial={{ opacity: 0, scale: 0.3 }}
            animate={opening ? { opacity: 1, scale: 2.2 } : { opacity: 0.12, scale: 0.8 }}
            transition={{ duration: 0.85, ease: "easeOut" }}
          />
          <motion.button
            tabIndex={0}
            type="button"
            data-invite-opening
            onClick={trigger}
            disabled={opening}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.96 }}
            aria-label={`Light the brass lamp to open: ${title}`}
            className="relative z-10 flex h-28 w-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-full border-2 border-[#e6c478] text-[#2c1d10] shadow-2xl"
            style={{ background: "radial-gradient(circle at 35% 30%, #f8e4b0 0%, #c8943c 65%, #7c5416 100%)" }}
          >
            <motion.span
              animate={opening ? { scale: [1, 1.45, 1.2], color: "#fff7cc" } : { scale: [1, 1.08, 1] }}
              transition={{ duration: 0.7, repeat: opening ? 0 : Infinity }}
            >
              <Flame size={34} strokeWidth={1.6} />
            </motion.span>
            <span className="text-[0.62rem] font-bold uppercase tracking-[0.18em]">{opening ? "Lit" : "Light lamp"}</span>
          </motion.button>
        </div>
      )}

      {kind === "scroll" && (
        <button
          type="button"
          data-invite-opening
          onClick={trigger}
          disabled={opening}
          aria-label={`Unroll parchment scroll: ${title}`}
          className="relative flex w-full max-w-[300px] cursor-pointer flex-col items-center outline-none"
        >
          <motion.div
            className="h-4 w-full rounded-full border border-[#e7cb8b] shadow-lg"
            style={{ background: "linear-gradient(180deg, #ebd092 0%, #a57a2d 100%)" }}
            animate={opening ? { y: -70 } : { y: 0 }}
            transition={{ type: "spring", stiffness: 90, damping: 14 }}
          />
          <motion.div
            className="flex w-[88%] flex-col items-center justify-center overflow-hidden border-x border-[#cfb37f] bg-[#fbf2de] px-5 text-[#332418] shadow-xl"
            initial={{ height: 76 }}
            animate={opening ? { height: 210 } : { height: 76 }}
            transition={{ type: "spring", stiffness: 80, damping: 15 }}
          >
            <ScrollText size={22} className="mb-1 text-[#996b27]" />
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7c5927]">
              {opening ? dateLine || "Welcome" : "Tap to unroll"}
            </span>
          </motion.div>
          <motion.div
            className="h-4 w-full rounded-full border border-[#e7cb8b] shadow-lg"
            style={{ background: "linear-gradient(180deg, #ebd092 0%, #a57a2d 100%)" }}
            animate={opening ? { y: 70 } : { y: 0 }}
            transition={{ type: "spring", stiffness: 90, damping: 14 }}
          />
        </button>
      )}

      {(kind === "gift" || kind === "birthday") && (
        <button
          type="button"
          data-invite-opening
          onClick={trigger}
          disabled={opening}
          aria-label={`Open ${kind}: ${title}`}
          className="relative flex flex-col items-center cursor-pointer outline-none"
        >
          <motion.div
            className="z-10 flex h-12 w-48 items-center justify-center rounded-t-xl border border-[#f2d493] bg-[#9b2f26] text-[#f9e3b0] shadow-lg"
            animate={opening ? { y: -95, rotate: -14, opacity: 0 } : { y: 0, rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 150, damping: 13 }}
          >
            {kind === "gift" ? <Gift size={22} /> : <Sparkles size={22} />}
          </motion.div>
          <motion.div
            className="flex h-28 w-44 flex-col items-center justify-center rounded-b-xl border border-t-0 border-[#e7c582]/70 bg-[#fdf5e6] px-4 text-[#2e2017] shadow-2xl"
            animate={opening ? { scale: 1.06 } : { scale: 1 }}
            transition={{ type: "spring", stiffness: 180, damping: 14 }}
          >
            <span className="text-[0.68rem] font-bold uppercase tracking-[0.2em] text-[#9b2f26]">
              {kind === "gift" ? "Tap to unwrap" : "Open letter"}
            </span>
          </motion.div>
        </button>
      )}

      <p className="mt-6 text-xs tracking-[0.16em] text-[#f3e5c6]/80">{hint}</p>
    </motion.div>
  );
}

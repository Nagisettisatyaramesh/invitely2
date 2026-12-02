import type { AnimationSequence } from "motion/react";
import { LottieArt } from "./LottieArt";
import styles from "./opening-gift.module.css";

// The gift jiggles while it waits, like a present asking to be opened. On the tap it squashes,
// springs up and bursts, and the invitation card rises from where it stood.
export function OpeningGift({ invitation }: { invitation: string }) {
  return <span className={styles.gift} aria-hidden="true">
    <span className={styles.card} data-gift-card><span>You’re invited</span><strong>{invitation}</strong></span>
    <span className={styles.shadow} data-gift-shadow />
    <span className={styles.art} data-gift-art><LottieArt name="gift-box" loop className={styles.fill} /></span>
  </span>;
}

export const giftOpening: AnimationSequence = [
  ["[data-gift-art]", { scaleY: [1, .84, 1.12, 1.3], scaleX: [1, 1.1, .94, 1.3], y: [0, 6, -18, -26], opacity: [1, 1, 1, 0] },
    { duration: .62, times: [0, .28, .62, 1], ease: "easeOut" }],
  ["[data-gift-shadow]", { scaleX: [1, 1.12, .7], opacity: [1, 1, 0] }, { at: 0, duration: .6, ease: "easeOut" }],
  ["[data-gift-card]", { y: ["30%", "-8%", "0%"], scale: [.7, 1.04, 1], opacity: [0, 1, 1] },
    { at: .44, duration: .62, ease: [.19, .74, .3, 1] }],
];

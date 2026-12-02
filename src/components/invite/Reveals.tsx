"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CelebrationBurst } from "./CelebrationBurst";
import styles from "./reveal.module.css";

type RevealProps = {
  title: string;
  dateLine: string;
  invitedLabel: string;
  hint: string;
  // Starts the music. Call it from a tap, so the browser lets audio play.
  onOpen: () => void;
  // The opening has finished and the invitation should show.
  onDone: () => void;
};

const CANDLES = 3;

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Birthday candles: blow them out by tapping each flame, or by blowing at the microphone
// if the guest allows it. When the last one goes out, confetti, then the invitation.
export function CandlesReveal({ title, invitedLabel, onOpen, onDone }: RevealProps) {
  const [lit, setLit] = useState<boolean[]>(() => Array(CANDLES).fill(true));
  const [listening, setListening] = useState(false);
  const [micNote, setMicNote] = useState("");
  // Known only in the browser; checked after the first render so server and browser agree.
  const [hasMic, setHasMic] = useState(false);
  useEffect(() => setHasMic(!!navigator.mediaDevices?.getUserMedia), []);
  const [done, setDone] = useState(false);
  const started = useRef(false);
  const stopMic = useRef<() => void>(() => undefined);
  const allOut = lit.every((l) => !l);

  const startMusicOnce = useCallback(() => {
    if (started.current) return;
    started.current = true;
    onOpen();
  }, [onOpen]);

  useEffect(() => () => stopMic.current(), []);

  useEffect(() => {
    if (!allOut || done) return;
    stopMic.current();
    const t = window.setTimeout(() => {
      setDone(true);
      window.setTimeout(onDone, prefersReducedMotion() ? 0 : 900);
    }, prefersReducedMotion() ? 0 : 1100);
    return () => window.clearTimeout(t);
  }, [allOut, done, onDone]);

  function blowOut(i: number) {
    startMusicOnce();
    setLit((prev) => prev.map((l, j) => (j === i ? false : l)));
  }

  async function listen() {
    startMusicOnce();
    setMicNote("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      let raf = 0;
      let loud = 0;
      stopMic.current = () => {
        cancelAnimationFrame(raf);
        stream.getTracks().forEach((t) => t.stop());
        void ctx.close().catch(() => undefined);
        setListening(false);
      };
      setListening(true);
      const tick = () => {
        analyser.getByteFrequencyData(data);
        const level = data.reduce((a, b) => a + b, 0) / data.length;
        // A short sustained gust, not a single click, puts out one candle at a time.
        loud = level > 42 ? loud + 1 : Math.max(0, loud - 1);
        if (loud > 6) {
          loud = 0;
          setLit((prev) => {
            const i = prev.indexOf(true);
            return i === -1 ? prev : prev.map((l, j) => (j === i ? false : l));
          });
        }
        raf = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      setMicNote("The microphone is not available. Tap each flame instead.");
    }
  }

  return (
    <div className={styles.screen} data-done={done} role="dialog" aria-label="Blow out the candles to open the invitation">
      <p className={styles.label}>{invitedLabel}</p>
      <p className={styles.names}>{title}</p>
      <div className={styles.cake}>
        <div className={styles.candles}>
          {lit.map((on, i) => (
            <button key={i} type="button" className={styles.flameButton} onClick={() => blowOut(i)} disabled={!on} aria-label={on ? `Blow out candle ${i + 1}` : `Candle ${i + 1} is out`} data-invite-opening={i === 0 ? true : undefined}>
              <span className={on ? styles.flame : styles.flameOut} aria-hidden="true" />
              <span className={styles.wick} aria-hidden="true" />
              <span className={styles.candle} aria-hidden="true" />
            </button>
          ))}
        </div>
        <div className={styles.tier} aria-hidden="true" />
        <div className={styles.plate} aria-hidden="true" />
      </div>
      {!allOut && (
        <>
          <p className={styles.hint} aria-live="polite">
            {listening ? "Blow gently towards your phone." : "Make a wish, then tap each flame to blow it out."}
          </p>
          <div className={styles.actions}>
            {!listening && hasMic && (
              <button type="button" className={styles.action} onClick={listen}>
                Blow with the microphone
              </button>
            )}
            <button type="button" className={styles.action} onClick={() => { startMusicOnce(); setLit(Array(CANDLES).fill(false)); }}>
              Blow them all out
            </button>
          </div>
          {micNote && <p className={styles.hint}>{micNote}</p>}
        </>
      )}
      {allOut && <CelebrationBurst />}
    </div>
  );
}

// A gold foil card over the date. Scratching away about half of it reveals the date, then
// the invitation. "Reveal" does the same for keyboards and anyone who prefers not to scratch.
export function ScratchReveal({ title, dateLine, invitedLabel, onOpen, onDone }: RevealProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [cleared, setCleared] = useState(false);
  const [done, setDone] = useState(false);
  const previous = useRef<{ x: number; y: number } | null>(null);
  const activePointer = useRef<number | null>(null);
  const lastMeasure = useRef(0);
  const finishTimer = useRef<number | null>(null);
  const finishing = useRef(false);
  const started = useRef(false);
  useEffect(() => () => {
    if (finishTimer.current !== null) window.clearTimeout(finishTimer.current);
  }, []);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    el.width = Math.round(rect.width * ratio);
    el.height = Math.round(rect.height * ratio);
    const ctx = el.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    const css = getComputedStyle(el);
    const accent = css.getPropertyValue("--inv-accent").trim() || "#c9a24a";
    const deep = css.getPropertyValue("--inv-accent-deep").trim() || "#9a7424";
    const g = ctx.createLinearGradient(0, 0, el.width, el.height);
    g.addColorStop(0, "#f3dc94");
    g.addColorStop(0.45, accent);
    g.addColorStop(0.55, "#fff1c2");
    g.addColorStop(1, deep);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, el.width, el.height);
    // A fine diagonal grain, like foil.
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = "#ffffff";
    for (let x = -el.height; x < el.width; x += 6 * ratio) {
      ctx.beginPath();
      ctx.moveTo(x, el.height);
      ctx.lineTo(x + el.height, 0);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = "rgba(60, 40, 10, .7)";
    ctx.font = `600 ${13 * ratio}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("Scratch to reveal the date", el.width / 2, el.height / 2 + 5 * ratio);
  }, []);

  function finish() {
    if (finishing.current) return;
    finishing.current = true;
    setCleared(true);
    if (prefersReducedMotion()) {
      onDone();
      return;
    }
    finishTimer.current = window.setTimeout(() => {
      setDone(true);
      finishTimer.current = window.setTimeout(onDone, 460);
    }, 850);
  }

  function startMusicOnce() {
    if (started.current) return;
    started.current = true;
    onOpen();
  }

  function measure() {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx || finishing.current) return;
    const { data } = ctx.getImageData(0, 0, el.width, el.height);
    let clear = 0;
    for (let i = 3; i < data.length; i += 68) if (data[i] < 128) clear++;
    if (clear / (data.length / 68) >= .4) finish();
  }

  function scratch(clientX: number, clientY: number) {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx || finishing.current) return;
    const rect = el.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * el.width;
    const y = ((clientY - rect.top) / rect.height) * el.height;
    const last = previous.current;
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    if (last) {
      ctx.lineWidth = el.width * .17;
      ctx.lineCap = "round";
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(x, y);
      ctx.stroke();
    } else {
      ctx.arc(x, y, el.width * .085, 0, Math.PI * 2);
      ctx.fill();
    }
    previous.current = { x, y };
    const now = performance.now();
    if (now - lastMeasure.current >= 95) {
      lastMeasure.current = now;
      measure();
    }
  }

  function release(pointerId: number) {
    if (activePointer.current !== pointerId) return;
    activePointer.current = null;
    previous.current = null;
    measure();
  }

  return (
    <div className={styles.screen} data-done={done} role="dialog" aria-label="Scratch the gold card to open the invitation">
      <p className={styles.label}>{invitedLabel}</p>
      <p className={styles.names}>{title}</p>
      <div className={styles.scratchCard}>
        <div className={styles.revealed} aria-live="polite">
          <span className={styles.revealedLabel}>Save the date</span>
          <span className={styles.revealedDate}>{dateLine || title}</span>
        </div>
        <canvas
          ref={canvas}
          className={styles.canvas}
          data-cleared={cleared}
          aria-hidden="true"
          onPointerDown={(e) => {
            if (activePointer.current !== null || e.button !== 0) return;
            startMusicOnce();
            activePointer.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            scratch(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => activePointer.current === e.pointerId && scratch(e.clientX, e.clientY)}
          onPointerUp={(e) => release(e.pointerId)}
          onPointerCancel={(e) => release(e.pointerId)}
          onLostPointerCapture={(e) => release(e.pointerId)}
        />
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.action} data-invite-opening onClick={() => { startMusicOnce(); finish(); }} disabled={cleared}>
          {cleared ? "Opening" : "Reveal without scratching"}
        </button>
      </div>
    </div>
  );
}

// Until the host's unlock time, guests see a countdown instead of the invitation. Hosts
// previewing their draft see straight through it.
export function SurpriseLock({ unlockAt, title, invitedLabel, onUnlock }: { unlockAt: string; title: string; invitedLabel: string; onUnlock: () => void }) {
  const target = Date.parse(unlockAt);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    if (now !== null && now >= target) onUnlock();
  }, [now, target, onUnlock]);
  // Above the opening screen, which waits underneath until the lock lifts.
  if (now === null) return <div className={styles.screen} style={{ zIndex: 60 }} />;
  const left = Math.max(0, target - now);
  const parts: [string, number][] = [
    ["days", Math.floor(left / 86_400_000)],
    ["hours", Math.floor((left / 3_600_000) % 24)],
    ["min", Math.floor((left / 60_000) % 60)],
    ["sec", Math.floor((left / 1000) % 60)],
  ];
  return (
    <div className={styles.screen} style={{ zIndex: 60 }} role="dialog" aria-label="This invitation opens later">
      <p className={styles.label}>{invitedLabel}</p>
      <p className={styles.names}>{title}</p>
      <p className={styles.hint}>A surprise is waiting. This invitation opens in</p>
      <div className={styles.lockTime} role="timer">
        {parts.filter(([unit, v]) => unit !== "days" || v > 0).map(([unit, v]) => (
          <span key={unit} className={styles.lockUnit}>
            {String(v).padStart(2, "0")}
            <small>{unit}</small>
          </span>
        ))}
      </div>
    </div>
  );
}

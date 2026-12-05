"use client";

import { useEffect, useRef } from "react";

/** Short original pentatonic phrase; loops while the box stays open. */
const PHRASE: readonly { hz: number; sec: number }[] = [
  { hz: 392, sec: 0.42 },
  { hz: 494, sec: 0.42 },
  { hz: 587, sec: 0.55 },
  { hz: 494, sec: 0.38 },
  { hz: 440, sec: 0.45 },
  { hz: 392, sec: 0.5 },
  { hz: 330, sec: 0.62 },
  { hz: 392, sec: 0.48 },
  { hz: 0, sec: 0.55 },
];

function phraseDuration() {
  return PHRASE.reduce((t, n) => t + n.sec, 0);
}

function playPhrase(ctx: AudioContext, out: GainNode, start: number, volume: number) {
  let t = start;
  for (const { hz, sec } of PHRASE) {
    if (hz > 0) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = hz;
      const peak = volume * 0.11;
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, t + sec);
      osc.connect(env);
      env.connect(out);
      osc.start(t);
      osc.stop(t + sec + 0.02);
    }
    t += sec;
  }
}

function closeContext(ctx: AudioContext, master: GainNode) {
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
  master.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.28);
  setTimeout(() => {
    if (ctx.state !== "closed") void ctx.close();
  }, 320);
}

/**
 * Gentle music-box timbre via Web Audio (no external file). Starts only when
 * `active` becomes true after a user gesture; one shared loop at a time.
 */
export function useMusicBoxMelody(active: boolean) {
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const session = useRef<{ ctx: AudioContext; master: GainNode } | null>(null);

  useEffect(() => {
    const clearTimer = () => {
      if (stopTimer.current !== null) {
        clearTimeout(stopTimer.current);
        stopTimer.current = null;
      }
    };

    if (!active) {
      clearTimer();
      const s = session.current;
      session.current = null;
      if (s) closeContext(s.ctx, s.master);
      return;
    }

    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    session.current = { ctx, master };
    void ctx.resume();

    const dur = phraseDuration();
    let cancelled = false;

    const loop = () => {
      if (cancelled || ctx.state === "closed") return;
      playPhrase(ctx, master, ctx.currentTime + 0.02, master.gain.value);
      stopTimer.current = setTimeout(loop, dur * 1000 - 40);
    };
    loop();

    return () => {
      cancelled = true;
      clearTimer();
      if (session.current?.ctx === ctx) session.current = null;
      closeContext(ctx, master);
    };
  }, [active]);
}
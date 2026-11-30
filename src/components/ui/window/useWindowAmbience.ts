"use client";

import { useEffect, useRef } from "react";

const SRC = "/audio/window-ambience.mp3";

/** Plays looped ambience only when explicitly enabled and the file exists. */
export function useWindowAmbience(enabled: boolean, available: boolean | null) {
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!enabled || available !== true) {
      if (audio.current) {
        audio.current.pause();
        audio.current.currentTime = 0;
        audio.current.src = "";
        audio.current = null;
      }
      return;
    }

    const el = new Audio(SRC);
    el.loop = true;
    el.volume = 0.25;
    audio.current = el;
    void el.play().catch(() => {
      el.pause();
      el.src = "";
      audio.current = null;
    });

    return () => {
      el.pause();
      el.src = "";
      audio.current = null;
    };
  }, [enabled, available]);
}
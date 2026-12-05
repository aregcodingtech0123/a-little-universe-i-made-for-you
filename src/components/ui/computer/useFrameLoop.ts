"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * Calls `step(dt)` once per animation frame while `active` and the page is visible. It stops when
 * the tab is hidden, and its frame request is cancelled when `active` turns false or on unmount.
 * `dt` is in seconds and capped, so a long pause never makes a jump.
 */
export function useFrameLoop(active: boolean, step: (dt: number) => void) {
  const stepRef = useRef(step);
  useLayoutEffect(() => {
    stepRef.current = step;
  });

  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      if (last) stepRef.current(Math.min(0.1, (now - last) / 1000));
      last = now;
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (raf) return;
      last = 0;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibility);
    if (!document.hidden) start();
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      stop();
    };
  }, [active]);
}

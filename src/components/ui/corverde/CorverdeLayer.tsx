"use client";

import { useCallback, useLayoutEffect, useRef, type PointerEvent } from "react";
import type { CorverdeController } from "@/components/corverde/useCorverde";
import { COARSE_MIN_HIT } from "@/lib/corverde/closeUp";
import { useCoarsePointer } from "@/lib/useMediaQuery";
import styles from "./Corverde.module.css";

interface CorverdeLayerProps {
  corverde: CorverdeController;
}

/**
 * Corverde's DOM side: an invisible, focusable control laid exactly over the 3D figure
 * (the animator moves it every frame), the speech bubble, and a live region that reads
 * each line out once. No layout state lives in React.
 */
export function CorverdeLayer({ corverde }: CorverdeLayerProps) {
  const { link, settings, loaded, message, dismiss, activate, announcement, label } = corverde;

  // a finger needs at least 44 px; the figure itself stays the size it is
  const coarse = useCoarsePointer();
  useLayoutEffect(() => {
    link.minHit = coarse ? COARSE_MIN_HIT : 30;
  }, [coarse, link]);

  const setButton = useCallback(
    (el: HTMLButtonElement | null) => {
      link.button = el;
      if (el) {
        // the animator owns these from here on
        el.tabIndex = -1;
        el.setAttribute("aria-hidden", "true");
        el.dataset.reachable = "false";
      } else {
        link.hover = false;
      }
    },
    [link],
  );

  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const setBubble = useCallback(
    (el: HTMLDivElement | null) => {
      bubbleRef.current = el;
      link.bubble = el;
    },
    [link],
  );

  useLayoutEffect(() => {
    const el = bubbleRef.current;
    link.bubbleSize = el ? { width: el.offsetWidth, height: el.offsetHeight } : { width: 0, height: 0 };
  }, [message, link]);

  const track = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    link.hover = true;
    link.pointer.x = e.clientX;
    link.pointer.y = e.clientY;
  };

  if (!loaded || !settings.visible) return <p className={styles.srOnly} role="status" aria-live="polite" />;

  return (
    <div className={styles.layer}>
      <button
        ref={setButton}
        type="button"
        className={styles.hit}
        aria-label={label}
        onClick={activate}
        onPointerEnter={track}
        onPointerMove={track}
        onPointerLeave={() => {
          link.hover = false;
        }}
      />
      {message && (
        <div
          key={message.seq}
          ref={setBubble}
          className={styles.bubble}
          // placed off screen until the animator positions it on the next frame
          style={{ transform: "translate3d(-9999px, 0, 0)" }}
          aria-hidden
          onClick={dismiss}
        >
          {message.text}
        </div>
      )}
      <p className={styles.srOnly} role="status" aria-live="polite">
        {message ? `Corverde: ${message.text}` : ""}
      </p>
      <p className={styles.srOnly} role="status" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}

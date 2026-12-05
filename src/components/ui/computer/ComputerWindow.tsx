"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { COMPUTER_APPS, findComputerApp, type ComputerApp, type ComputerNav } from "@/lib/computer/screens";
import { findVideo } from "@/lib/computer/videos";
import { computerWindowFontSize, computerWindowRect } from "@/lib/computer/windowLayout";
import { usePrefersReducedMotion } from "@/lib/useMediaQuery";
import { useViewportSize } from "@/lib/useViewportSize";
import { Desktop } from "./Desktop";
import { Garden } from "./Garden";
import { VideoMessages } from "./VideoMessages";
import styles from "./Computer.module.css";

interface ComputerWindowProps {
  computer: ComputerNav;
  onOpenApp: (app: ComputerApp) => void;
  onOpenVideo: (id: string) => void;
}

/**
 * The computer's interface. It lies exactly over the monitor's glass (`computerWindowRect` reads
 * where the camera put it) and lights up once the camera has arrived, with a short CRT start-up.
 * Which screen is showing, and the video in the player, belong to the navigation reducer, so Back
 * and Esc climb out of them one level at a time; everything inside a screen is its own.
 */
export function ComputerWindow({ computer, onOpenApp, onOpenVideo }: ComputerWindowProps) {
  const { width, height } = useViewportSize();
  const reducedMotion = usePrefersReducedMotion();
  const rect = computerWindowRect(width, height);
  const fontSize = computerWindowFontSize(rect);
  const pixel = Math.max(2, Math.min(5, Math.round(fontSize / 4)));
  const root = useRef<HTMLDivElement>(null);
  const lastApp = useRef<ComputerApp | null>(null);
  const { on, screen, video } = computer;

  if (screen !== "desktop") lastApp.current = screen;

  // Focus goes where the visitor will want it on each screen (after the room's own Back focus has
  // settled): the first program, the first star, the first message, the player.
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => {
      root.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus({ preventScroll: true });
    }, 90);
    return () => clearTimeout(t);
  }, [on, screen, video]);

  const app = screen === "desktop" ? null : findComputerApp(screen);
  const videoTitle = video ? findVideo(video)?.title : undefined;
  const title = videoTitle ?? app?.title ?? "Little Place";

  const box = {
    left: rect.x,
    top: rect.y,
    width: rect.width,
    height: rect.height,
    fontSize,
  } as CSSProperties;

  return (
    <div
      ref={root}
      className={styles.window}
      style={box}
      data-visible={on}
      data-screen={screen}
      data-calm={reducedMotion}
      role="dialog"
      aria-label={`Computer: ${title}`}
      aria-hidden={!on}
      inert={!on}
    >
      <div className={styles.titlebar}>
        <span className={styles.titleHeart} aria-hidden />
        <h1 className={styles.title}>{title}</h1>
        <span className={styles.titleDots} aria-hidden>
          <i />
          <i />
          <i />
        </span>
      </div>
      <div className={styles.body}>
        {screen === "desktop" && (
          <Desktop
            active={on}
            reducedMotion={reducedMotion}
            pixel={pixel}
            onOpenApp={onOpenApp}
            focusApp={COMPUTER_APPS.some((a) => a.id === lastApp.current) ? lastApp.current : null}
          />
        )}
        {screen === "garden" && <Garden active={on} reducedMotion={reducedMotion} />}
        {screen === "videos" && (
          <VideoMessages videoId={video} active={on} pixel={pixel} onOpen={onOpenVideo} />
        )}
      </div>
      <div className={styles.glass} aria-hidden />
    </div>
  );
}

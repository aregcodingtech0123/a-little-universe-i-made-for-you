"use client";

import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import {
  composeSprite,
  createWalker,
  ENVELOPE_SPRITE,
  HEART_SPRITE,
  poke,
  SPRITE_WIDTH,
  STAR_SPRITE,
  stepWalker,
  walkerLook,
  type Walker,
} from "@/lib/computer/pixelCorverde";
import { COMPUTER_APPS, COMPUTER_GREETING, type ComputerApp } from "@/lib/computer/screens";
import { drawRows, PixelSprite } from "./PixelSprite";
import { useFrameLoop } from "./useFrameLoop";
import styles from "./Computer.module.css";

interface DesktopProps {
  /** The desktop is on screen: Pixel Corverde strolls only while it is. */
  active: boolean;
  reducedMotion: boolean;
  /** Whole-number zoom for the pixel pictures (from the window's size). */
  pixel: number;
  onOpenApp: (app: ComputerApp) => void;
  /** The app to focus when the desktop comes back (the one just closed). */
  focusApp: ComputerApp | null;
}

const ICONS: Record<ComputerApp, readonly string[]> = { garden: STAR_SPRITE, videos: ENVELOPE_SPRITE };

/** Canvas around the sprite, with headroom for little hearts. */
const ACTOR = { width: 26, height: 30, spriteX: 4, spriteY: 14 } as const;

export function Desktop({ active, reducedMotion, pixel, onOpenApp, focusApp }: DesktopProps) {
  return (
    <div className={styles.desktop}>
      <header className={styles.hello}>
        <PixelSprite rows={HEART_SPRITE} scale={Math.max(2, pixel)} className={styles.helloHeart} />
        <h2 className={styles.greeting}>{COMPUTER_GREETING}</h2>
        <p className={styles.helloSub}>Choose something to open.</p>
      </header>

      <ul className={styles.icons} aria-label="Programs">
        {COMPUTER_APPS.map((app, i) => (
          <li key={app.id}>
            <button
              type="button"
              className={styles.icon}
              data-autofocus={focusApp ? (focusApp === app.id ? "" : undefined) : i === 0 ? "" : undefined}
              onClick={() => onOpenApp(app.id)}
            >
              <PixelSprite rows={ICONS[app.id]} scale={Math.max(2, Math.round(pixel * 0.9))} className={styles.iconArt} />
              <span className={styles.iconLabel}>{app.label}</span>
              <span className={styles.iconBlurb}>{app.blurb}</span>
            </button>
          </li>
        ))}
      </ul>

      <DesktopCorverde active={active} reducedMotion={reducedMotion} pixel={pixel} />
    </div>
  );
}

/** Pixel Corverde, strolling along the bottom of the desktop. Tap it for a little reaction. */
function DesktopCorverde({ active, reducedMotion, pixel }: { active: boolean; reducedMotion: boolean; pixel: number }) {
  const floor = useRef<HTMLDivElement>(null);
  const actor = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const walker = useRef<Walker>(createWalker(40));
  const size = useRef({ width: 300 });
  const paintedKey = useRef("");

  useLayoutEffect(() => {
    const el = floor.current;
    if (!el) return;
    const measure = () => {
      size.current.width = el.clientWidth;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const paint = useCallback(() => {
    const w = walker.current;
    const look = walkerLook(w);
    const el = actor.current;
    const cv = canvas.current;
    if (!el || !cv) return;
    const x = Math.round(w.x + look.dx - ACTOR.width / 2);
    el.style.transform = `translate3d(${x * pixel}px, ${-look.dy * pixel}px, 0)`;
    const heartPhase = look.hearts ? Math.floor(w.modeT * 8) : -1;
    const key = `${w.face}|${look.pose.body}|${look.pose.eyes}|${look.pose.mouth}|${look.pose.blush}|${heartPhase}`;
    if (key === paintedKey.current) return;
    paintedKey.current = key;
    const c2 = cv.getContext("2d");
    if (!c2) return;
    c2.clearRect(0, 0, ACTOR.width, ACTOR.height);
    drawRows(c2, composeSprite(look.pose), ACTOR.spriteX, ACTOR.spriteY, { flip: w.face < 0 });
    if (look.hearts) {
      const rise = (w.modeT * 8) % 6;
      drawRows(c2, HEART_SPRITE, 2, Math.round(10 - rise));
      drawRows(c2, HEART_SPRITE, 17, Math.round(8 - ((rise + 3) % 6)));
    }
  }, [pixel]);

  const frame = useCallback(
    (dt: number) => {
      const logicalWidth = size.current.width / pixel;
      walker.current = stepWalker(walker.current, dt, {
        min: SPRITE_WIDTH / 2 + 1,
        max: Math.max(SPRITE_WIDTH / 2 + 2, logicalWidth - SPRITE_WIDTH / 2 - 1),
        still: reducedMotion,
        rng: Math.random,
      });
      paint();
    },
    [pixel, reducedMotion, paint],
  );

  useFrameLoop(active, frame);

  // Paint once even when it is not animating (reduced motion still shows it).
  useEffect(() => {
    paintedKey.current = "";
    paint();
  }, [paint, active]);

  const onPoke = () => {
    walker.current = poke(walker.current, reducedMotion);
    paint();
  };

  return (
    <div className={styles.floor} ref={floor}>
      <button
        ref={actor}
        type="button"
        className={styles.actor}
        style={{ width: ACTOR.width * pixel, height: ACTOR.height * pixel }}
        aria-label="Pixel Corverde. Press to say hello."
        onClick={onPoke}
      >
        <canvas
          ref={canvas}
          width={ACTOR.width}
          height={ACTOR.height}
          style={{ width: ACTOR.width * pixel, height: ACTOR.height * pixel, imageRendering: "pixelated" }}
          aria-hidden
        />
      </button>
      <p className={styles.floorHint} aria-hidden>
        Tap Corverde to say hi
      </p>
    </div>
  );
}

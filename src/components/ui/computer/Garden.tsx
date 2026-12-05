"use client";

import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import {
  gardenReducer,
  gardenStart,
  gardenStatus,
  GARDEN_SIZE,
  STAR_COUNT,
  starSpots,
  type GardenState,
} from "@/lib/computer/garden";
import {
  composeSprite,
  createWalker,
  HEART_SPRITE,
  PIXEL_PALETTE,
  poke,
  SPRITE_HEIGHT,
  SPRITE_WIDTH,
  STAR_SLOT_SPRITE,
  STAR_SPRITE,
  startReaction,
  stepWalker,
  walkerLook,
  walkTo,
  type ReactionId,
  type Walker,
} from "@/lib/computer/pixelCorverde";
import { seededRandom } from "@/lib/textures";
import { drawRows } from "./PixelSprite";
import { useFrameLoop } from "./useFrameLoop";
import styles from "./Computer.module.css";

const { width: GW, height: GH } = GARDEN_SIZE;
const GROUND_Y = 80;
const FEET_Y = 88;
const SLOT_X = (i: number) => 3 + i * 11;
const SLOT_Y = 3;

type Particle =
  | { kind: "fly"; x0: number; y0: number; x1: number; y1: number; t: number; dur: number; land: "slot" | "give" }
  | { kind: "spark" | "heart"; x: number; y: number; vx: number; vy: number; t: number; life: number };

interface GardenProps {
  active: boolean;
  reducedMotion: boolean;
}

/** The little star garden. Game rules live in lib/computer/garden.ts; this draws and wires them up. */
export function Garden({ active, reducedMotion }: GardenProps) {
  const [state, dispatch] = useReducer(gardenReducer, undefined, () => gardenStart(0));
  const stateRef = useRef<GardenState>(state);
  const area = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scale, setScale] = useState(2);

  const walker = useRef<Walker>(createWalker(GW / 2));
  const particles = useRef<Particle[]>([]);
  const clock = useRef(0);
  const landed = useRef(0);
  const gave = useRef(0);
  const joyOnArrive = useRef(false);
  const giveClock = useRef(0);
  const giveSent = useRef(0);
  const celebrateClock = useRef(0);
  const nextJoyAt = useRef(0);
  const lastJoy = useRef<ReactionId | null>(null);
  const backdrop = useRef<HTMLCanvasElement | null>(null);

  useLayoutEffect(() => {
    stateRef.current = state;
  });

  // whole-number zoom where it fits, a plain fraction on the very smallest screens
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    const measure = () => {
      const raw = Math.min(el.clientWidth / GW, el.clientHeight / GH);
      setScale(raw >= 2 ? Math.floor(raw) : Math.max(1, raw));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const joy = reducedMotion ? "hearts" : "hop";

  const collect = useCallback(
    (index: number) => {
      const cur = stateRef.current;
      if (cur.phase !== "collecting" || cur.collected.includes(index)) return;
      const [sx, sy] = starSpots(cur.round)[index];
      const slot = cur.collected.length;
      dispatch({ type: "collect", index });
      if (reducedMotion) {
        landed.current += 1;
      } else {
        particles.current.push({ kind: "fly", x0: sx, y0: sy, x1: SLOT_X(slot) + 4, y1: SLOT_Y + 4, t: 0, dur: 0.55, land: "slot" });
      }
      const w = walker.current;
      const bounds = { min: SPRITE_WIDTH / 2 + 1, max: GW - SPRITE_WIDTH / 2 - 1, still: reducedMotion };
      walker.current = walkTo({ ...w, face: sx > w.x ? 1 : -1 }, sx, bounds);
      joyOnArrive.current = true;
    },
    [reducedMotion],
  );

  const give = useCallback(() => {
    if (stateRef.current.phase !== "ready") return;
    dispatch({ type: "give" });
    giveClock.current = 0;
    giveSent.current = 0;
    walker.current = walkTo(walker.current, GW / 2, { min: 10, max: GW - 10, still: reducedMotion });
  }, [reducedMotion]);

  const replay = useCallback(() => {
    if (stateRef.current.phase !== "celebrating") return;
    dispatch({ type: "replay" });
    landed.current = 0;
    gave.current = 0;
    particles.current = [];
    walker.current = createWalker(walker.current.x);
  }, []);

  const frame = useCallback(
    (dt: number) => {
      const cv = canvas.current;
      const ctx = cv?.getContext("2d");
      if (!cv || !ctx) return;
      const st = stateRef.current;
      clock.current += dt;
      const t = clock.current;

      let w = stepWalker(walker.current, dt, {
        min: SPRITE_WIDTH / 2 + 1,
        max: GW - SPRITE_WIDTH / 2 - 1,
        still: reducedMotion,
        wander: false, // it only walks where the garden sends it
        rng: Math.random,
      });
      if (joyOnArrive.current && w.mode === "idle") {
        joyOnArrive.current = false;
        w = startReaction(w, joy);
      }
      walker.current = w;

      const head = { x: w.x, y: FEET_Y - SPRITE_HEIGHT - walkerLook(w).dy + 3 };

      if (st.phase === "giving") {
        giveClock.current += dt;
        const gap = reducedMotion ? 0.05 : 0.22;
        while (giveSent.current < STAR_COUNT && giveClock.current >= giveSent.current * gap) {
          const k = giveSent.current;
          giveSent.current += 1;
          gave.current += 1;
          if (reducedMotion) continue;
          particles.current.push({ kind: "fly", x0: SLOT_X(k) + 4, y0: SLOT_Y + 4, x1: head.x, y1: head.y, t: 0, dur: 0.6, land: "give" });
        }
        const done = reducedMotion ? 0.35 : STAR_COUNT * gap + 0.9;
        if (giveClock.current >= done && w.mode !== "walk") {
          dispatch({ type: "given" });
          celebrateClock.current = 0;
          nextJoyAt.current = 0;
          walker.current = startReaction(walker.current, "hearts");
        }
      }

      if (st.phase === "celebrating" && !reducedMotion) {
        celebrateClock.current += dt;
        if (walker.current.mode === "idle" && celebrateClock.current >= nextJoyAt.current) {
          const pool: ReactionId[] = ["hop", "twirl", "hearts", "wiggle"];
          const options = pool.filter((r) => r !== lastJoy.current);
          const pick = options[Math.floor(Math.random() * options.length)];
          lastJoy.current = pick;
          walker.current = startReaction(walker.current, pick);
          nextJoyAt.current = celebrateClock.current + 0.15;
          for (let i = 0; i < 6; i++) {
            particles.current.push({
              kind: i % 2 ? "heart" : "spark",
              x: head.x + (Math.random() - 0.5) * 14,
              y: head.y,
              vx: (Math.random() - 0.5) * 14,
              vy: -(10 + Math.random() * 16),
              t: 0,
              life: 1.1 + Math.random() * 0.5,
            });
          }
        }
      }

      // particles
      const keep: Particle[] = [];
      for (const p of particles.current) {
        p.t += dt;
        if (p.kind === "fly") {
          if (p.t >= p.dur) {
            if (p.land === "slot") landed.current += 1;
            else
              for (let i = 0; i < 4; i++)
                keep.push({ kind: "spark", x: p.x1, y: p.y1, vx: (Math.random() - 0.5) * 24, vy: -Math.random() * 18, t: 0, life: 0.6 });
            continue;
          }
        } else {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.t >= p.life) continue;
        }
        keep.push(p);
      }
      particles.current = keep;

      draw(ctx, st, w, t);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reducedMotion, joy],
  );

  const draw = (ctx: CanvasRenderingContext2D, st: GardenState, w: Walker, t: number) => {
    if (!backdrop.current) backdrop.current = paintBackdrop();
    ctx.clearRect(0, 0, GW, GH);
    ctx.drawImage(backdrop.current, 0, 0);

    // faint background stars that twinkle
    BG_STARS.forEach(([x, y], i) => {
      const on = reducedMotion || Math.sin(t * 1.6 + i * 1.7) > -0.2;
      ctx.fillStyle = on ? "#cfe9d2" : "#5d7d78";
      ctx.fillRect(x, y, 1, 1);
    });

    // stars still in the garden
    if (st.phase === "collecting") {
      starSpots(st.round).forEach(([x, y], i) => {
        if (st.collected.includes(i)) return;
        const bob = reducedMotion ? 0 : Math.round(Math.sin(t * 2 + i * 1.3));
        drawRows(ctx, STAR_SPRITE, Math.round(x - 4), Math.round(y - 4) + bob);
      });
    }

    // the counter: five slots, filled as the stars land
    for (let i = 0; i < STAR_COUNT; i++) {
      drawRows(ctx, i < landed.current - gave.current ? STAR_SPRITE : STAR_SLOT_SPRITE, SLOT_X(i), SLOT_Y);
    }

    // Corverde
    const look = walkerLook(w);
    const celebrating = st.phase === "celebrating";
    const pose = celebrating && w.mode === "idle" ? { ...look.pose, eyes: "heart" as const, mouth: "open" as const, blush: true } : look.pose;
    const px = Math.round(w.x + look.dx - SPRITE_WIDTH / 2);
    const py = FEET_Y - SPRITE_HEIGHT - look.dy;
    // a soft shadow on the grass
    ctx.fillStyle = "rgba(5,25,16,0.35)";
    ctx.fillRect(px + 3, FEET_Y, SPRITE_WIDTH - 6, 1);
    drawRows(ctx, composeSprite(pose), px, py, { flip: w.face < 0 });
    if (look.hearts || (celebrating && reducedMotion)) {
      const rise = reducedMotion ? 0 : (w.modeT * 8) % 6;
      drawRows(ctx, HEART_SPRITE, px - 3, Math.round(py - 6 - rise));
      drawRows(ctx, HEART_SPRITE, px + SPRITE_WIDTH - 4, Math.round(py - 9 - ((rise + 3) % 6)));
    }

    // things in flight
    for (const p of particles.current) {
      if (p.kind === "fly") {
        const u = Math.min(1, p.t / p.dur);
        const e = u * u * (3 - 2 * u);
        const x = p.x0 + (p.x1 - p.x0) * e;
        const y = p.y0 + (p.y1 - p.y0) * e - 8 * Math.sin(Math.PI * u);
        drawRows(ctx, STAR_SPRITE, Math.round(x - 4), Math.round(y - 4));
      } else if (p.kind === "heart") {
        drawRows(ctx, HEART_SPRITE, Math.round(p.x - 3), Math.round(p.y - 3));
      } else {
        ctx.fillStyle = p.t > p.life * 0.6 ? PIXEL_PALETTE.y : PIXEL_PALETTE.Y;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      }
    }
  };

  useFrameLoop(active, frame);

  // draw once even when idle (and for reduced motion, which only needs a few repaints)
  useEffect(() => {
    if (!active) return;
    frame(0);
  }, [active, state, frame]);

  // keep keyboard focus useful as the game moves on
  const starButtons = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    if (state.phase !== "collecting" || state.collected.length === 0) return;
    const next = starButtons.current.find((b, i) => b && !state.collected.includes(i));
    const t = setTimeout(() => next?.focus({ preventScroll: true }), 30);
    return () => clearTimeout(t);
  }, [state.phase, state.collected]);

  // a tap on Corverde itself gives a little reaction, whatever the garden is doing
  const onStageClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * GW;
    const y = ((e.clientY - box.top) / box.height) * GH;
    const w = walker.current;
    if (Math.abs(x - w.x) <= SPRITE_WIDTH / 2 + 2 && y >= FEET_Y - SPRITE_HEIGHT - 6 && y <= FEET_Y + 4 && w.mode !== "walk") {
      walker.current = poke(w, reducedMotion);
    }
  };

  const spots = starSpots(state.round);
  const firstOpen = state.collected.length === 0 ? 0 : -1;

  return (
    <div className={styles.garden} ref={area}>
      <div
        className={styles.stage}
        style={{ width: GW * scale, height: GH * scale, ["--s" as string]: scale }}
        data-phase={state.phase}
      >
        <canvas ref={canvas} className={styles.stageCanvas} width={GW} height={GH} aria-hidden onClick={onStageClick} />

        {state.phase === "collecting" &&
          spots.map(([x, y], i) =>
            state.collected.includes(i) ? null : (
              <button
                key={`${state.round}-${i}`}
                ref={(el) => {
                  starButtons.current[i] = el;
                }}
                type="button"
                className={styles.starButton}
                style={{ left: `${(x / GW) * 100}%`, top: `${(y / GH) * 100}%` }}
                data-autofocus={i === firstOpen ? "" : undefined}
                aria-label={`Collect star ${i + 1} of ${STAR_COUNT}`}
                onClick={() => collect(i)}
              />
            ),
          )}

        <p className={styles.counter} aria-hidden>
          {state.collected.length} of {STAR_COUNT}
        </p>

        {(state.phase === "ready" || state.phase === "celebrating") && (
          <div className={styles.moment}>
            <p className={styles.momentText}>
              {state.phase === "ready" ? "You found all five stars!" : "Corverde loves them. Thank you!"}
            </p>
            {state.phase === "ready" ? (
              <button type="button" className={styles.actionButton} autoFocus onClick={give}>
                Give the stars
              </button>
            ) : (
              <button type="button" className={styles.actionButton} autoFocus onClick={replay}>
                Play again
              </button>
            )}
          </div>
        )}
      </div>

      {/* said aloud once per change; the visible caption above is decoration for sighted visitors */}
      <p className={styles.srOnly} role="status" aria-live="polite">
        {gardenStatus(state)}
      </p>
    </div>
  );
}

// ------------------------------------------------------------------------------ the picture

const BG_STARS: readonly (readonly [number, number])[] = (() => {
  const rand = seededRandom(23);
  return Array.from({ length: 16 }, () => [Math.floor(rand() * GW), Math.floor(rand() * 44)] as const);
})();

const SKY = ["#0b1530", "#0e1c3a", "#112445", "#142d4f", "#173659", "#1a3f5f", "#1d4766"];

/** Sky, hills, grass and flowers: drawn once into an offscreen canvas. */
function paintBackdrop(): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = GW;
  cv.height = GH;
  const ctx = cv.getContext("2d")!;
  const band = 56 / SKY.length;
  SKY.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(0, Math.floor(i * band), GW, Math.ceil(band) + 1);
  });
  // a pale moon
  ctx.fillStyle = "#e9efd8";
  ctx.fillRect(108, 8, 5, 5);
  ctx.fillRect(107, 9, 7, 3);
  ctx.fillStyle = "#1a3f5f";
  ctx.fillRect(110, 9, 3, 3);
  // far and near hills
  for (let x = 0; x < GW; x++) {
    const far = 58 + Math.round(4 * Math.sin(x / 14) + 3 * Math.sin(x / 5.3));
    ctx.fillStyle = "#123c46";
    ctx.fillRect(x, far, 1, GROUND_Y - far);
    const near = 67 + Math.round(3 * Math.sin(x / 9 + 1) + 2 * Math.sin(x / 3.1));
    ctx.fillStyle = "#0f4a3a";
    ctx.fillRect(x, near, 1, GROUND_Y - near);
  }
  // the grass
  ctx.fillStyle = "#1f7a52";
  ctx.fillRect(0, GROUND_Y, GW, 1);
  ctx.fillStyle = "#16603f";
  ctx.fillRect(0, GROUND_Y + 1, GW, GH - GROUND_Y - 1);
  ctx.fillStyle = "#104d33";
  for (let y = GROUND_Y + 4; y < GH; y += 4) ctx.fillRect(0, y, GW, 1);
  const rand = seededRandom(31);
  const colors = ["#d98a82", "#efe3cb", "#c49a4a", "#ffd98a"];
  for (let i = 0; i < 22; i++) {
    const x = Math.floor(rand() * GW);
    const y = GROUND_Y + 2 + Math.floor(rand() * (GH - GROUND_Y - 4));
    ctx.fillStyle = "#2f9a66";
    ctx.fillRect(x, y + 1, 1, 1);
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(x, y, 1, 1);
  }
  return cv;
}

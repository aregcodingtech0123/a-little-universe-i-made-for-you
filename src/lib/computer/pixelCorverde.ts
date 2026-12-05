/**
 * Pixel Corverde: a small pixel-art translation of the 3D mascot that lives only inside the
 * computer. Everything here is data and pure logic: the sprite is composed from palette-indexed
 * rows, and the little brain that walks, blinks and reacts is a plain function of time, so it
 * can be tested without a browser. The 3D Corverde (components/scene/corverde) is not touched.
 */

/** Palette keys → colours. The body, eye and mouth colours are the 3D model's (a test keeps them equal). */
export const PIXEL_PALETTE: Readonly<Record<string, string>> = {
  d: "#123c2d", // deep emerald outline
  g: "#16865a", // emerald body
  h: "#65c995", // highlight
  w: "#ffffff", // sclera
  i: "#65d878", // iris
  p: "#0a1410", // pupil
  m: "#0c3a2b", // mouth
  b: "#ff8e8a", // blush
  l: "#43e65c", // heart eyes / little hearts
  y: "#ffd98a", // star
  Y: "#fff3c4", // star glint
  z: "#3b5c4c", // an empty star slot
  c: "#efe3cb", // cream (the envelope)
  r: "#d98a82", // rose
};

export const SPRITE_WIDTH = 18;
export const SPRITE_HEIGHT = 16;

export type BodyFrame = "idle" | "squash" | "stretch";
export type EyeFrame = "open" | "lookLeft" | "lookRight" | "blink" | "happy" | "heart";
export type MouthFrame = "smile" | "open" | "none";

export interface SpritePose {
  body: BodyFrame;
  eyes: EyeFrame;
  mouth: MouthFrame;
  blush: boolean;
}

/** Row ranges `[firstColumn, lastColumn]` of each body frame, top to bottom, ending on the bottom row. */
const PROFILES: Record<BodyFrame, readonly (readonly [number, number])[]> = {
  idle: [[6, 11], [4, 13], [3, 14], [2, 15], [1, 16], [1, 16], [1, 16], [1, 16], [1, 16], [1, 16], [2, 15], [3, 14]],
  squash: [[5, 12], [3, 14], [1, 16], [0, 17], [0, 17], [0, 17], [0, 17], [0, 17], [1, 16], [2, 15]],
  stretch: [[6, 11], [5, 12], [4, 13], [3, 14], [3, 14], [2, 15], [2, 15], [2, 15], [2, 15], [2, 15], [2, 15], [3, 14], [3, 14], [4, 13]],
};

/** Top row of the eyes for each body frame (the eyes are five rows tall). */
const EYE_ROW: Record<BodyFrame, number> = { idle: 6, squash: 8, stretch: 4 };

const EYE_COLUMNS = [3, 10] as const;

const EYES: Record<EyeFrame, readonly string[]> = {
  open: [".www.", "wiiiw", "wipiw", "wipiw", ".www."],
  lookLeft: [".www.", "wiiiw", "wpiiw", "wpiiw", ".www."],
  lookRight: [".www.", "wiiiw", "wiipw", "wiipw", ".www."],
  blink: [".....", ".....", "ppppp", ".....", "....."],
  happy: [".....", ".ppp.", "p...p", ".....", "....."],
  heart: [".l.l.", "lllll", "lllll", ".lll.", "..l.."],
};

const MOUTHS: Record<Exclude<MouthFrame, "none">, readonly string[]> = {
  smile: ["m..m", ".mm."],
  open: ["mmmm", ".mm."],
};

function bodyRows(frame: BodyFrame): string[][] {
  const profile = PROFILES[frame];
  const top = SPRITE_HEIGHT - profile.length;
  const rows: string[][] = Array.from({ length: SPRITE_HEIGHT }, () => Array<string>(SPRITE_WIDTH).fill("."));
  profile.forEach(([a, b], r) => {
    const row = rows[top + r];
    const edge = r === 0 || r === profile.length - 1;
    for (let c = a; c <= b; c++) row[c] = edge || c === a || c === b ? "d" : "g";
    // a small shine, upper left
    if (r === 2 && b - a > 6) row[a + 2] = "h";
    if (r === 3 && b - a > 6) row[a + 2] = "h";
  });
  return rows;
}

function stamp(rows: string[][], art: readonly string[], row: number, col: number) {
  art.forEach((line, r) => {
    for (let c = 0; c < line.length; c++) {
      if (line[c] !== ".") rows[row + r][col + c] = line[c];
    }
  });
}

const cache = new Map<string, readonly string[]>();

/** Composes one frame (SPRITE_WIDTH × SPRITE_HEIGHT, palette keys, "." = transparent). */
export function composeSprite(pose: SpritePose): readonly string[] {
  const key = `${pose.body}|${pose.eyes}|${pose.mouth}|${pose.blush ? 1 : 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const rows = bodyRows(pose.body);
  const eyeRow = EYE_ROW[pose.body];
  for (const col of EYE_COLUMNS) stamp(rows, EYES[pose.eyes], eyeRow, col);
  if (pose.mouth !== "none") stamp(rows, MOUTHS[pose.mouth], eyeRow + 5, 7);
  if (pose.blush) {
    stamp(rows, ["bb"], eyeRow + 5, 3);
    stamp(rows, ["bb"], eyeRow + 5, 13);
  }
  const out = rows.map((r) => r.join(""));
  cache.set(key, out);
  return out;
}

/** A 9 × 9 star to collect. */
export const STAR_SPRITE: readonly string[] = [
  "....Y....",
  "...yYy...",
  "...yYy...",
  "yyyyYyyyy",
  ".yyYYYyy.",
  "..yyYyy..",
  "..yy.yy..",
  ".yy...yy.",
  ".y.....y.",
];

/** The same star in the colour of an empty slot. */
export const STAR_SLOT_SPRITE: readonly string[] = STAR_SPRITE.map((r) => r.replace(/[yY]/g, "z"));

/** A 7 × 6 heart. */
export const HEART_SPRITE: readonly string[] = [".ll.ll.", "lllllll", "lllllll", ".lllll.", "..lll..", "...l..."];

/** An 11 × 8 sealed envelope, the Video Messages icon. */
export const ENVELOPE_SPRITE: readonly string[] = [
  "ccccccccccc",
  "crcccccccrc",
  "ccrcccccrcc",
  "cccrcccrccc",
  "ccccrcrcccc",
  "ccccclccccc",
  "ccccccccccc",
  "ccccccccccc",
];

// ---------------------------------------------------------------------------------- behaviour

export type ReactionId = "hop" | "wiggle" | "twirl" | "hearts";

/** Seconds each reaction runs. */
export const REACTION_TIME: Record<ReactionId, number> = { hop: 0.6, wiggle: 0.7, twirl: 0.8, hearts: 1.5 };

/** Walking speed in logical pixels per second. */
export const WALK_SPEED = 16;

export interface Walker {
  /** Centre of the sprite, in logical pixels. */
  x: number;
  face: 1 | -1;
  mode: "idle" | "walk" | "react";
  /** Seconds in the current mode. */
  modeT: number;
  /** How long to stand still before the next stroll. */
  idleFor: number;
  target: number;
  reaction: ReactionId | null;
  lastReaction: ReactionId | null;
  /** Seconds until the next blink; while negative-and-above -BLINK_TIME the eyes are shut. */
  blinkIn: number;
  /** Pokes since the last heart reaction, so hearts come now and then, not every time. */
  pokes: number;
}

export const BLINK_TIME = 0.14;

export interface StepContext {
  /** Walkable range of `x`. */
  min: number;
  max: number;
  /** Reduced motion: no strolling and no hopping; it still blinks and changes expression. */
  still: boolean;
  /** Stroll about on its own while idle (default). Off in the garden, where it only goes where it is sent. */
  wander?: boolean;
  rng: () => number;
}

const between = (rng: () => number, a: number, b: number) => a + rng() * (b - a);

export function createWalker(x: number, rng: () => number = Math.random): Walker {
  return {
    x,
    face: 1,
    mode: "idle",
    modeT: 0,
    idleFor: between(rng, 1.2, 3),
    target: x,
    reaction: null,
    lastReaction: null,
    blinkIn: between(rng, 1.5, 4),
    pokes: 0,
  };
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Sends the walker towards `x` (ignored while it is reacting, or when motion is reduced). */
export function walkTo(w: Walker, x: number, ctx: Pick<StepContext, "min" | "max" | "still">): Walker {
  if (ctx.still || w.mode === "react") return w;
  const target = clamp(x, ctx.min, ctx.max);
  if (Math.abs(target - w.x) < 1) return w;
  return { ...w, mode: "walk", modeT: 0, target, face: target > w.x ? 1 : -1 };
}

/** A tap on Corverde: a small reaction, never the same one twice running. */
export function poke(w: Walker, still: boolean, rng: () => number = Math.random): Walker {
  const pool: ReactionId[] = still ? ["hearts"] : ["hop", "wiggle", "twirl", "hearts"];
  const wantsHearts = w.pokes >= 2;
  let pick: ReactionId = wantsHearts && pool.includes("hearts") ? "hearts" : pool[Math.floor(rng() * pool.length)];
  if (pick === w.lastReaction && pool.length > 1) pick = pool[(pool.indexOf(pick) + 1) % pool.length];
  return {
    ...w,
    mode: "react",
    modeT: 0,
    reaction: pick,
    lastReaction: pick,
    pokes: pick === "hearts" ? 0 : w.pokes + 1,
  };
}

/** Plays one named reaction (used for the garden's celebration). */
export function startReaction(w: Walker, reaction: ReactionId): Walker {
  return { ...w, mode: "react", modeT: 0, reaction, lastReaction: reaction };
}

export function stepWalker(w: Walker, dt: number, ctx: StepContext): Walker {
  let next = { ...w, modeT: w.modeT + dt, blinkIn: w.blinkIn - dt };
  if (next.blinkIn < -BLINK_TIME) next.blinkIn = between(ctx.rng, 2, 5);

  if (next.mode === "react") {
    const limit = next.reaction ? REACTION_TIME[next.reaction] : 0;
    if (next.modeT >= limit) {
      next = { ...next, mode: "idle", modeT: 0, reaction: null, idleFor: between(ctx.rng, 1.2, 3) };
    }
    return next;
  }

  if (ctx.still) return { ...next, mode: "idle" };

  if (next.mode === "walk") {
    const dir = next.target > next.x ? 1 : -1;
    const x = next.x + dir * WALK_SPEED * dt;
    const arrived = dir > 0 ? x >= next.target : x <= next.target;
    return arrived
      ? { ...next, x: next.target, mode: "idle", modeT: 0, idleFor: between(ctx.rng, 1.2, 3.5) }
      : { ...next, x };
  }

  if (ctx.wander !== false && next.modeT >= next.idleFor) {
    let target = between(ctx.rng, ctx.min, ctx.max);
    if (Math.abs(target - next.x) < 14) target = clamp(next.x + (next.x > (ctx.min + ctx.max) / 2 ? -1 : 1) * 24, ctx.min, ctx.max);
    return { ...next, mode: "walk", modeT: 0, target, face: target > next.x ? 1 : -1 };
  }
  return next;
}

export interface WalkerLook {
  pose: SpritePose;
  /** Horizontal nudge in logical pixels (a wiggle). */
  dx: number;
  /** Lift above the ground in logical pixels. */
  dy: number;
  /** Little hearts float up. */
  hearts: boolean;
}

const IDLE_POSE: SpritePose = { body: "idle", eyes: "open", mouth: "smile", blush: false };

export function walkerLook(w: Walker): WalkerLook {
  const blinking = w.blinkIn <= 0;
  let pose: SpritePose = { ...IDLE_POSE, eyes: blinking ? "blink" : w.face > 0 ? "lookRight" : "lookLeft" };
  let dx = 0;
  let dy = 0;
  let hearts = false;

  if (w.mode === "walk") {
    const step = Math.floor(w.modeT / 0.18) % 2 === 1;
    pose = { ...pose, body: step ? "squash" : "idle" };
  } else if (w.mode === "react" && w.reaction) {
    const t = w.modeT / REACTION_TIME[w.reaction];
    switch (w.reaction) {
      case "hop":
        dy = Math.round(10 * Math.sin(Math.PI * Math.min(1, t)));
        pose = { body: t < 0.12 || t > 0.88 ? "squash" : "stretch", eyes: "happy", mouth: "open", blush: false };
        break;
      case "wiggle":
        dx = Math.round(Math.sin(w.modeT * 38) * 1.6);
        pose = { body: "idle", eyes: "happy", mouth: "smile", blush: true };
        break;
      case "twirl": {
        const flip = Math.floor(w.modeT / 0.1) % 2 === 1;
        pose = { body: "idle", eyes: flip ? "lookLeft" : "lookRight", mouth: "open", blush: false };
        dy = Math.round(3 * Math.sin(Math.PI * Math.min(1, t)));
        break;
      }
      case "hearts":
        pose = { body: "idle", eyes: "heart", mouth: "open", blush: true };
        hearts = true;
        break;
    }
  }
  return { pose, dx, dy, hearts };
}

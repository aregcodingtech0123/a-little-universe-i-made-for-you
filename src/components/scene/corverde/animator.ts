import { Color, MathUtils, Vector3, type BufferAttribute, type Group, type Mesh, type PerspectiveCamera, type Points, type Sprite } from "three";
import { besidePage, pageRect, SPOTS, type SpotKey, type WorldSpot } from "@/lib/corverde/anchors";
import { introGreetWorldPosition } from "@/lib/corverde/introEntrance";
import { HIT_MAX, HIT_MAX_CLOSE_UP, hitShiftFor } from "@/lib/corverde/closeUp";
import { GESTURE_TIME, type CorverdeDirective, type CorverdeLink, type Expression, type Gesture } from "@/lib/corverde/types";
import { uiInsets } from "../cameraPose";
import { heartEyesFrame, heartEyesMorph, heartIrisScale } from "./heartEyes";
import { BODY, COLORS, PARTICLE_COUNT, type CorverdeResources } from "./model";

/** The scene graph parts the animator moves. */
export interface Rig {
  root: Group;
  motion: Group;
  eyes: [Group, Group];
  irises: [Mesh, Mesh];
  pupils: [Mesh, Mesh];
  heartIrises: [Mesh, Mesh];
  lids: [Mesh, Mesh];
  shines: [Group, Group];
  smile: Mesh;
  mouthO: Mesh;
  blush: [Mesh, Mesh];
  arms: [Group, Group];
  legs: [Group, Group];
  wings: [Group, Group];
  glow: Sprite;
  heart: Mesh;
  particles: Points;
}

// ---------------------------------------------------------------- expressions
interface Face {
  /** 0 open … 1 closed. */
  lid: number;
  /** Eye height (1 = normal). */
  wide: number;
  blush: number;
  mouthO: number;
  smile: number;
  /** Head tilt (roll), radians. */
  tilt: number;
  /** Eyes up (+) or down (−). */
  up: number;
  /** Looks away from the visitor. */
  away: number;
  glow: number;
}

const FACES: Record<Expression, Face> = {
  happy: { lid: 0, wide: 0.88, blush: 0.18, mouthO: 0, smile: 1.12, tilt: 0.04, up: 0, away: 0, glow: 1 },
  curious: { lid: 0, wide: 1.12, blush: 0, mouthO: 0.14, smile: 0.82, tilt: 0.26, up: 0.1, away: 0, glow: 1 },
  shy: { lid: 0.22, wide: 0.92, blush: 0.8, mouthO: 0, smile: 0.85, tilt: -0.16, up: -0.2, away: 1, glow: 0.9 },
  sleepy: { lid: 0.6, wide: 0.95, blush: 0.08, mouthO: 0, smile: 0.5, tilt: 0.12, up: -0.25, away: 0, glow: 0.45 },
  surprised: { lid: 0, wide: 1.28, blush: 0, mouthO: 1, smile: 0, tilt: 0, up: 0.05, away: 0, glow: 1.25 },
  thoughtful: { lid: 0.12, wide: 1, blush: 0.05, mouthO: 0, smile: 0.9, tilt: 0.1, up: 1, away: 0, glow: 0.85 },
};

const FACE_KEYS = Object.keys(FACES.happy) as (keyof Face)[];

// ---------------------------------------------------------------- gestures / idle
/** What stays under reduced motion: nothing that travels, spins or bounces. */
const STILL_OK = new Set<Gesture | "land">([
  "eyesSmile",
  "heartLight",
  "heartEyes",
  "curiousLook",
  "wave",
  "stretch",
]);

type Idle =
  | "doubleBlink"
  | "lookAround"
  | "tilt"
  | "swingFeet"
  | "chase"
  | "doze"
  | "spin"
  | "upsideDown"
  | "closer"
  | "reach"
  | "lookUp"
  | "gazeDrift"
  | "wave"
  | "tinyBounce";

const IDLE_TIME: Record<Idle, number> = {
  doubleBlink: 0.7,
  lookAround: 2.6,
  tilt: 1.8,
  swingFeet: 3.2,
  chase: 2.2,
  doze: 3.5,
  spin: 1.0,
  upsideDown: 2.2,
  closer: 3.0,
  reach: 2.2,
  lookUp: 2.8,
  gazeDrift: 4.5,
  wave: 1.4,
  tinyBounce: 0.85,
};

/** Piecewise keyframes `[progress, value]`, eased between neighbouring keys. */
type Keys = readonly (readonly [number, number])[];
const keyframes = (p: number, k: Keys) => {
  if (p <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    if (p <= k[i][0]) {
      const [p0, v0] = k[i - 1];
      const [p1, v1] = k[i];
      return MathUtils.lerp(v0, v1, MathUtils.smoothstep(p, p0, p1));
    }
  }
  return k[k.length - 1][1];
};

/** The entrance pop: scale (with overshoot), and the stretch / squash that goes with it. */
const POP_SCALE: Keys = [[0, 0], [0.16, 1.18], [0.4, 0.93], [0.62, 1.04], [0.82, 0.99], [1, 1]];
const POP_SY: Keys = [[0, 1], [0.12, 1.24], [0.3, 1.08], [0.46, 0.78], [0.6, 1.08], [0.78, 0.97], [1, 1]];
const POP_SX: Keys = [[0, 1], [0.12, 0.84], [0.3, 0.95], [0.46, 1.22], [0.6, 0.95], [0.78, 1.02], [1, 1]];

/** Smooth 0 → 1 → 0 with flat ends. */
const bump = (p: number) => Math.sin(Math.PI * MathUtils.clamp(p, 0, 1)) ** 2;
const easeInOut = (p: number) => MathUtils.smootherstep(p, 0, 1);
/** 0 → 1 → hold → 0: for poses held through the middle of a gesture. */
const hold = (p: number, a = 0.18, b = 0.82) => MathUtils.smoothstep(p, 0, a) * (1 - MathUtils.smoothstep(p, b, 1));
/** Idle blink duration (close → hold → open), seconds. */
const BLINK_DURATION = 0.19;
/**
 * Eyes never close to a line: a blink is a soft squint down to this fraction of their height,
 * a deliberate lid expression (sleepy, happy "smile eyes", dozing) to a slightly lower one.
 */
export const BLINK_MIN_SCALE = 0.6;
export const LID_MIN_SCALE = 0.45;
const blinkCurve = (u: number) => {
  const x = MathUtils.clamp(u, 0, 1);
  if (x <= 0.38) return MathUtils.smootherstep(0, 0.38, x);
  if (x <= 0.52) return 1;
  return 1 - MathUtils.smootherstep(0.52, 1, x);
};
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

/** Corverde stands this far in front of the camera when beside a page. */
const PAGE_DEPTH = 0.6;

const tmp = new Vector3();
const tmp2 = new Vector3();
const camFwd = new Vector3();
const camRight = new Vector3();
const camUp = new Vector3();
const burstDir = new Vector3();
const warm = new Color();

interface Flight {
  from: Vector3;
  /** Lifted, a little to one side, and biased towards the start: it rises first. */
  ctrl: Vector3;
  fromScale: number;
  t: number;
  duration: number;
}

interface Target {
  position: Vector3;
  look: Vector3;
  scale: number;
  perch: boolean;
  hidden: boolean;
  page: boolean;
  /** Offset of the touch target relative to the figure, in px (see `hitShiftFor`). */
  hitShift: readonly [number, number] | null;
}

/**
 * Drives one Corverde. Holds all per-frame state in plain objects and reuses its vectors;
 * React only hands it a new directive when something meaningful happens.
 */
export class CorverdeAnimator {
  private rig: Rig;
  private res: CorverdeResources;
  private link: CorverdeLink;

  private pos = new Vector3();
  private scale = 1;
  private visible = 0;
  private placed = false;
  /** Frames rendered so far: while hidden at first, the figure is drawn at a vanishing size so its shaders compile early. */
  private frames = 0;
  private spot: SpotKey | null = null;
  private flight: Flight | null = null;
  private target: Target = {
    position: new Vector3(),
    look: new Vector3(),
    scale: 1,
    perch: false,
    hidden: false,
    page: false,
    hitShift: null,
  };
  private perched = 0;

  private face: Face = { ...FACES.happy };
  private time = 0;
  private gesture: { kind: Gesture | "land"; t: number; seq: number; burst: boolean; dir: 1 | -1 } | null = null;
  private lastCue = -1;
  private idle: { kind: Idle; t: number; dir: Vector3 } | null = null;
  private nextIdleAt = rand(6, 10);
  private blinkAt = rand(1.5, 4);
  private blinkT = -1;
  private nextMoteAt = rand(2, 4);
  private trailAt = 0;
  private lastFlightT = 0;

  // particles: a fixed pool, oldest reused first
  private pLife = new Float32Array(PARTICLE_COUNT);
  private pMax = new Float32Array(PARTICLE_COUNT);
  private pVel = new Float32Array(PARTICLE_COUNT * 3);
  private pBright = new Float32Array(PARTICLE_COUNT);
  private pNext = 0;
  private pAlive = false;

  // what was last written to the DOM, to skip identical writes
  private dom = freshDom();
  private center = new Vector3();
  private radiusPx = 0;
  private screen = { x: 0, y: 0 };

  constructor(rig: Rig, res: CorverdeResources, link: CorverdeLink) {
    this.rig = rig;
    this.res = res;
    this.link = link;
    rig.motion.rotation.order = "YXZ";
  }

  update(
    directive: CorverdeDirective,
    camera: PerspectiveCamera,
    size: { width: number; height: number },
    rawDelta: number,
    reducedMotion: boolean,
  ) {
    const dt = Math.min(rawDelta, 0.1);
    this.time += dt;
    const t = this.time;
    const animate = !reducedMotion;
    const { rig } = this;

    // ---------- where to be ----------
    this.resolve(directive.spot, camera, size, directive, reducedMotion);
    const tg = this.target;
    if (!this.placed) {
      this.pos.copy(tg.position);
      this.scale = tg.scale;
      this.visible = tg.hidden ? 0 : 1;
      this.perched = tg.perch ? 1 : 0;
      this.placed = true;
      this.spot = directive.spot;
    }
    if (directive.spot !== this.spot) {
      this.spot = directive.spot;
      const distance = this.pos.distanceTo(tg.position);
      const introHop = directive.introLock && (directive.spot === "intro.recess" || directive.spot === "intro.hide");
      if (!animate || distance < 0.003 || introHop) {
        // no flight: arrive (or appear) in place
        this.flight = null;
        this.pos.copy(tg.position);
        this.scale = tg.scale;
      } else {
        camRight.setFromMatrixColumn(camera.matrixWorld, 0);
        const from = this.pos.clone();
        const ctrl = from
          .clone()
          .lerp(tg.position, 0.35)
          .addScaledVector(camRight, distance * 0.12 * (Math.random() < 0.5 ? -1 : 1));
        ctrl.y = Math.max(from.y, tg.position.y) + 0.06 + Math.min(0.45, distance * 0.16);
        this.flight = {
          from,
          ctrl,
          fromScale: this.scale,
          t: 0,
          duration: MathUtils.clamp(0.85 + distance * 0.42, 0.9, 2.5),
        };
        this.idle = null;
      }
    }

    let flying = 0;
    if (this.flight) {
      const f = this.flight;
      f.t = Math.min(1, f.t + dt / f.duration);
      const e = easeInOut(f.t);
      const u = 1 - e;
      // quadratic Bézier to the *live* target, so a moving target is still met exactly
      this.pos
        .copy(f.from)
        .multiplyScalar(u * u)
        .addScaledVector(f.ctrl, 2 * u * e)
        .addScaledVector(tg.position, e * e);
      this.scale = MathUtils.lerp(f.fromScale, tg.scale, e);
      flying = Math.sin(Math.PI * f.t);
      this.lastFlightT = f.t;
      if (f.t >= 1) {
        this.flight = null;
        this.startGesture("land", -2, animate);
      }
    } else {
      this.pos.lerp(tg.position, 1 - Math.exp(-6 * dt));
      this.scale = MathUtils.damp(this.scale, tg.scale, 6, dt);
    }
    this.visible = MathUtils.damp(this.visible, tg.hidden ? 0 : 1, tg.hidden ? 9 : 3.5, dt);
    // feet down only once it has landed
    this.perched = MathUtils.damp(this.perched, tg.perch && !this.flight ? 1 : 0, 6, dt);

    // ---------- cues from the behaviour layer ----------
    const cue = directive.cue;
    if (cue && cue.seq !== this.lastCue) {
      if (this.startGesture(cue.gesture, cue.seq, animate)) {
        this.lastCue = cue.seq;
      }
    }
    const g = this.gesture;
    let gp = 0;
    if (g) {
      g.t += dt / GESTURE_TIME[g.kind];
      gp = Math.min(1, g.t);
      if (g.t >= 1) {
        this.gesture = null;
        if (g.kind === "popIn") this.link.popLanded = true;
      }
    }

    // ---------- idle variations (only when nothing else is going on) ----------
    const calm = directive.calm && !this.flight && !g && !directive.introLock;
    if (!calm) {
      if (!directive.calm) this.idle = null;
      this.nextIdleAt = Math.max(this.nextIdleAt, t + 4);
    } else if (!this.idle && t >= this.nextIdleAt) {
      this.nextIdleAt = t + rand(7, 15);
      // not every interval produces something
      if (Math.random() < 0.65) this.startIdle(directive, animate);
    }
    const idle = this.idle;
    let ip = 0;
    if (idle) {
      idle.t += dt / IDLE_TIME[idle.kind];
      ip = Math.min(1, idle.t);
      if (idle.t >= 1) this.idle = null;
    }
    const idleIs = (k: Idle) => (idle && idle.kind === k ? ip : -1);

    // ---------- expression ----------
    const goal = FACES[directive.expression];
    const k = 1 - Math.exp(-5 * dt);
    const f = this.face;
    for (const key of FACE_KEYS) f[key] += (goal[key] - f[key]) * k;

    // ---------- blinking ----------
    if (t >= this.blinkAt && this.blinkT < 0) this.blinkT = 0;
    let blink = 0;
    if (this.blinkT >= 0) {
      this.blinkT += dt / BLINK_DURATION;
      blink = blinkCurve(Math.min(1, this.blinkT));
      if (this.blinkT >= 1) {
        this.blinkT = -1;
        this.blinkAt = t + rand(2.4, 6);
      }
    }
    const db = idleIs("doubleBlink");
    if (db >= 0) {
      const dbU = (db % 0.5) / 0.5;
      blink = Math.max(blink, blinkCurve(dbU));
    }

    // ---------- body motion (model space, scaled with the figure) ----------
    const m = rig.motion;
    let y = 0;
    let yaw = 0;
    let pitch = 0;
    let roll = 0;
    let sx = 1;
    let sy = 1;
    const off = tmp2.set(0, 0, 0);
    const floating = 1 - this.perched;

    if (animate && !directive.reading) {
      // gentle float and sway; perched it just breathes
      y += (Math.sin(t * 1.55) * 0.0045 + Math.sin(t * 0.7) * 0.0015) * floating;
      roll += Math.sin(t * 0.85) * 0.05 * floating;
      yaw += Math.sin(t * 0.5) * 0.08 * floating;
    }
    if (animate) {
      const breathe = Math.sin(t * 2.1) * 0.012;
      sx += breathe * 0.5;
      sy -= breathe * 0.5;
    }

    // facing: towards the visitor, turned partly towards what it is looking at
    camera.getWorldDirection(camFwd);
    tmp.copy(camera.position).sub(this.pos);
    const yawCam = Math.atan2(tmp.x, tmp.z);
    tmp.copy(tg.look).sub(this.pos);
    const yawLook = Math.atan2(tmp.x, tmp.z);
    const lookDelta = MathUtils.clamp(wrapAngle(yawLook - yawCam), -0.9, 0.9);
    const lookPitch = MathUtils.clamp(Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z)), -0.6, 0.6);
    tmp.copy(camera.position).sub(this.pos);
    const camPitch = MathUtils.clamp(Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z)), -0.9, 0.9);
    // the face stays mostly towards the visitor; the eyes do most of the looking
    yaw += yawCam + lookDelta * 0.28 + f.away * 0.5;
    pitch += -camPitch * 0.5 - (lookPitch - camPitch) * 0.12 - f.up * 0.16;
    roll += f.tilt;

    // eyes: towards the look target, or the pointer while hovered
    let gx = MathUtils.clamp(lookDelta * 0.9, -1, 1) - f.away * 0.8;
    let gy = MathUtils.clamp(lookPitch * 1.2, -1, 1) + f.up * 0.9;
    if (this.link.hover && this.radiusPx > 0) {
      const dx = (this.link.pointer.x - this.screen.x) / (this.radiusPx * 3);
      const dy = (this.link.pointer.y - this.screen.y) / (this.radiusPx * 3);
      gx = MathUtils.clamp(dx, -1, 1);
      gy = MathUtils.clamp(-dy, -1, 1);
      roll += 0.1; // a little more attentive
      sx *= 1.03;
      sy *= 1.03;
    }

    // flight: bank into the turn and lean forward
    if (this.flight) {
      roll += Math.sin(this.lastFlightT * Math.PI * 2) * 0.12;
      pitch += 0.12 * flying;
    }

    // ---------- gestures ----------
    const arms = { l: -0.5, r: 0.5 };
    let lidOverride = 0;
    let smileBoost = 0;
    let heart = 0;
    let heartEye = 0;
    let heartWiden = 0;
    let heartBeat = 0;
    let flutter = 0;
    let popShown = -1;
    if (g) {
      switch (g.kind) {
        case "wobble":
          roll += Math.sin(gp * Math.PI * 5) * 0.22 * (1 - gp * 0.35);
          sx += Math.sin(gp * Math.PI * 6) * 0.08 * (1 - gp);
          yaw += Math.sin(gp * Math.PI * 4) * 0.12 * (1 - gp);
          break;
        case "happyJump": {
          const h = Math.sin(gp * Math.PI);
          sy -= h * 0.14 * (gp < 0.15 ? 1 : 0);
          y += h * 0.022;
          sy += h * 0.06 * Math.max(0, gp - 0.75);
          break;
        }
        case "curiousLook": {
          const h = hold(gp, 0.2, 0.75);
          pitch -= 0.18 * h;
          roll += 0.12 * h;
          gx = MathUtils.lerp(gx, 0.85, h);
          gy = MathUtils.lerp(gy, 0.15, h * 0.5);
          break;
        }
        case "heartEyes": {
          const hf = heartEyesFrame(gp);
          heartWiden = hf.heartWiden;
          heartEye = hf.heartEye;
          heartBeat = hf.heartBeat;
          gx = MathUtils.lerp(gx, 0, heartEye * 0.85); // the hearts look straight at the visitor
          break;
        }
        case "popIn": {
          // the entrance: out of nowhere, overshoots, hops, lands with a squash, settles
          popShown = keyframes(gp, POP_SCALE);
          y += 0.05 * Math.sin(Math.PI * MathUtils.clamp(gp / 0.46, 0, 1)) +
            0.014 * Math.sin(Math.PI * MathUtils.clamp((gp - 0.5) / 0.3, 0, 1));
          sy *= keyframes(gp, POP_SY);
          sx *= keyframes(gp, POP_SX);
          roll += Math.sin(gp * Math.PI * 2) * 0.1 * (1 - gp);
          smileBoost = 0.3 * bump(gp);
          break;
        }
        case "wave": {
          const h = hold(gp, 0.15, 0.85);
          arms.r = MathUtils.lerp(arms.r, 2.45 + Math.sin(gp * Math.PI * 7) * 0.35, h);
          roll += 0.08 * h;
          smileBoost = 0.2 * h;
          break;
        }
        case "bounce": {
          const c = Math.sin(gp * Math.PI);
          sy -= c * 0.16 * (gp < 0.22 ? 1 : 0);
          y += c * 0.018;
          sx += c * 0.04;
          sy += c * 0.05 * Math.max(0, gp - 0.65);
          break;
        }
        case "hop":
          y += Math.sin(gp * Math.PI) * 0.016;
          sy += Math.sin(gp * Math.PI * 2) * 0.05;
          break;
        case "spin":
          yaw += easeInOut(gp) * Math.PI * 2;
          y += bump(gp) * 0.006;
          break;
        case "excitedSpin": {
          const h = hold(gp);
          y += Math.sin(gp * Math.PI) * 0.02;
          yaw += easeInOut(gp) * Math.PI * 2;
          arms.l = MathUtils.lerp(arms.l, -2.2, h);
          arms.r = MathUtils.lerp(arms.r, 2.2, h);
          break;
        }
        case "eyesSmile":
          lidOverride = hold(gp, 0.12, 0.85);
          smileBoost = 0.3 * lidOverride;
          break;
        case "sparkle":
          y += bump(gp) * 0.006;
          if (!g.burst) {
            g.burst = true;
            this.burst(10, 0.06);
          }
          break;
        case "heartLight":
          heart = gp;
          smileBoost = 0.2 * bump(gp);
          break;
        case "celebrate": {
          const h = hold(gp, 0.15, 0.85);
          y += bump(gp) * 0.085;
          yaw += easeInOut(MathUtils.clamp((gp - 0.2) / 0.55, 0, 1)) * Math.PI * 2;
          arms.l = MathUtils.lerp(arms.l, -2.3, h);
          arms.r = MathUtils.lerp(arms.r, 2.3, h);
          if (!g.burst && gp > 0.4) {
            g.burst = true;
            this.burst(14, 0.09);
          }
          break;
        }
        case "stretch": {
          const h = hold(gp, 0.25, 0.75);
          arms.l = MathUtils.lerp(arms.l, -2.75, h);
          arms.r = MathUtils.lerp(arms.r, 2.75, h);
          sy += 0.07 * h;
          sx -= 0.03 * h;
          lidOverride = Math.max(0, 1 - gp * 2.2) * 0.8;
          break;
        }
        case "somersault": {
          // a turn about the body's own horizontal axis, forward or backward, with arms drawn
          // in so the silhouette stays a heart; a small hop and a soft landing
          const h = hold(gp, 0.12, 0.88);
          pitch += g.dir * easeInOut(gp) * Math.PI * 2;
          y += Math.sin(gp * Math.PI) * 0.03;
          arms.l = MathUtils.lerp(arms.l, -0.2, h);
          arms.r = MathUtils.lerp(arms.r, 0.2, h);
          const landing = Math.sin(Math.PI * MathUtils.clamp((gp - 0.8) / 0.2, 0, 1));
          sy -= 0.07 * landing;
          sx += 0.04 * landing;
          smileBoost = 0.25 * h;
          break;
        }
        case "flutter":
          flutter = bump(gp);
          y += flutter * 0.01;
          smileBoost = 0.15 * flutter;
          break;
        case "tiltShy": {
          const h = hold(gp, 0.2, 0.8);
          roll += 0.3 * h;
          gx -= 0.6 * h;
          smileBoost = 0.1 * h;
          break;
        }
        case "land":
          sy -= Math.sin(gp * Math.PI) * 0.06;
          sx += Math.sin(gp * Math.PI) * 0.04;
          y += Math.sin(gp * Math.PI * 2) * 0.003 * (1 - gp);
          break;
      }
    }

    if (directive.holdIntroHeartEyes) {
      const hf = heartEyesFrame(0.52);
      heartWiden = Math.max(heartWiden, hf.heartWiden);
      heartEye = Math.max(heartEye, hf.heartEye);
      heartBeat = Math.max(heartBeat, hf.heartBeat);
      gx = MathUtils.lerp(gx, 0, heartEye * 0.85);
    }

    // ---------- idle variations ----------
    if (idle) {
      const b = bump(ip);
      switch (idle.kind) {
        case "lookAround":
          gx = MathUtils.lerp(gx, Math.sin(ip * Math.PI * 2) * 1, b);
          yaw += Math.sin(ip * Math.PI * 2) * 0.35 * b;
          break;
        case "tilt":
          roll += 0.28 * b;
          break;
        case "swingFeet":
          break; // handled with the legs
        case "chase":
          off.addScaledVector(idle.dir, 0.032 * bump(MathUtils.clamp((ip - 0.15) / 0.75, 0, 1)));
          gx = MathUtils.lerp(gx, idle.dir.x > 0 ? 1 : -1, b);
          arms.r = MathUtils.lerp(arms.r, 1.8, bump(MathUtils.clamp((ip - 0.3) / 0.5, 0, 1)));
          break;
        case "doze":
          lidOverride = Math.max(lidOverride, 0.75 * hold(ip, 0.25, 0.75));
          pitch += 0.12 * b;
          break;
        case "spin":
          yaw += easeInOut(ip) * Math.PI * 2;
          break;
        case "upsideDown":
          roll += Math.PI * hold(ip, 0.35, 0.6);
          y += 0.012 * b;
          break;
        case "closer":
          off.addScaledVector(idle.dir, 0.03 * b);
          break;
        case "reach": {
          // towards the glass (it is to Corverde's left at the window); then pulls back
          const r = bump(MathUtils.clamp(ip / 0.75, 0, 1));
          arms.l = MathUtils.lerp(arms.l, -1.85, r);
          off.x -= 0.006 * r;
          gx = MathUtils.lerp(gx, -1, r);
          break;
        }
        case "lookUp":
          gy = MathUtils.lerp(gy, 1, b);
          gx = MathUtils.lerp(gx, Math.sin(ip * Math.PI) * 0.9 - 0.45, b);
          pitch -= 0.25 * b;
          break;
        case "gazeDrift":
          gx = MathUtils.lerp(gx, -0.8 + ip * 1.2, b);
          gy = MathUtils.lerp(gy, 0.15, b);
          break;
        case "wave":
          arms.r = MathUtils.lerp(arms.r, 2.3 + Math.sin(ip * Math.PI * 6) * 0.3, hold(ip));
          break;
        case "tinyBounce": {
          const b = bump(ip) * 0.55;
          y += b * 0.004;
          sy -= b * 0.03;
          break;
        }
      }
    }

    m.position.set(off.x, y + off.y, off.z);
    m.rotation.set(pitch, yaw, roll);
    m.scale.set(sx, sy, (sx + sy) / 2);

    // ---------- face ----------
    // Heart eyes own the eyes: no squint or lid is applied over the hearts.
    const heartMorph = MathUtils.clamp(heartEye, 0, 1);
    const { heartVis, irisVis: irisMorph, closeGate } = heartEyesMorph(heartMorph);
    const lidExpr = MathUtils.clamp(Math.max(f.lid, lidOverride), 0, 1) * closeGate;
    const blinkAmt = MathUtils.clamp(blink, 0, 1) * closeGate;
    const irisVis = Math.max(0.0001, irisMorph);
    const heartW = heartIrisScale(heartMorph, heartBeat);
    for (let i = 0; i < 2; i++) {
      const eye = rig.eyes[i];
      // a soft squint: the eye gets shorter and a touch wider, never a line
      const stagger = i === 1 ? blinkAmt * 0.06 : 0;
      const blinkSquash = 1 - (blinkAmt - stagger) * (1 - BLINK_MIN_SCALE);
      const lidSquash = 1 - lidExpr * (1 - LID_MIN_SCALE);
      const squash = Math.min(blinkSquash, lidSquash);
      const wideY = 1.02 + f.wide * 0.12 + heartWiden * 0.08;
      eye.position.x = (i === 0 ? -0.019 : 0.019) + gx * 0.0028;
      const baseY = 0.009 + gy * 0.0024;
      // the upper lid comes down: the lower edge of the eye stays roughly where it was
      eye.position.y = baseY - (1 - squash) * 0.0045;
      eye.scale.set(1 + heartWiden * 0.06 + (1 - squash) * 0.07, wideY * squash, 1);
      rig.lids[i].visible = false;
      const heartsUp = heartVis > 0.12;
      rig.shines[i].visible = !heartsUp;
      rig.shines[i].scale.setScalar(1);
      rig.blush[i].scale.set(1.3, 0.8, 1);
      rig.irises[i].visible = !heartsUp;
      rig.irises[i].scale.set(irisVis, irisVis, 1);
      rig.pupils[i].visible = !heartsUp && irisVis > 0.02;
      rig.pupils[i].scale.set(irisVis, irisVis, 1);
      const heartMesh = rig.heartIrises[i];
      if (heartMesh) {
        heartMesh.scale.set(heartW, heartW, 1);
        heartMesh.visible = heartVis > 0.06;
      }
    }
    this.res.materials.blush.opacity = MathUtils.clamp(f.blush, 0, 1) * 0.6;

    const mouthO = MathUtils.clamp(f.mouthO, 0, 1);
    const smileAmt = MathUtils.clamp(f.smile + smileBoost, 0.35, 1.35);
    const oWeight = MathUtils.smoothstep(mouthO, 0.12, 0.72);
    const smileWeight = 1 - oWeight;
    rig.smile.visible = smileWeight > 0.04;
    rig.mouthO.visible = mouthO > 0.06;
    rig.smile.scale.set(
      Math.max(0.0001, smileAmt * smileWeight),
      Math.max(0.0001, (0.8 + smileAmt * 0.2) * smileWeight),
      1,
    );
    rig.mouthO.scale.setScalar(Math.max(0.0001, 0.42 + mouthO * 0.75));
    const mouthRollGoal =
      directive.expression === "curious" ? 0.065 : directive.expression === "shy" ? -0.035 : 0;
    rig.smile.rotation.z += (mouthRollGoal - rig.smile.rotation.z) * k;
    rig.mouthO.rotation.z = rig.smile.rotation.z * mouthO;

    // ---------- limbs and wings ----------
    rig.arms[0].rotation.z = arms.l + (animate ? Math.sin(t * 1.3) * 0.06 : 0);
    rig.arms[1].rotation.z = arms.r - (animate ? Math.sin(t * 1.3 + 1) * 0.06 : 0);
    const swing = idleIs("swingFeet");
    const sitting = -1.35 * this.perched;
    for (let i = 0; i < 2; i++) {
      const phase = i === 0 ? 0 : Math.PI;
      let a = sitting;
      if (animate) {
        a += Math.sin(t * 2.2 + phase) * 0.12 * floating; // dangling
        if (swing >= 0) a += Math.sin(t * 6 + phase) * 0.32 * bump(swing);
      }
      rig.legs[i].rotation.x = a;
    }
    const spread = MathUtils.lerp(0.35, 1.2, this.perched);
    const flapRate = Math.max(MathUtils.lerp(9, 34, flying), flutter * 40);
    const flap = animate
      ? Math.sin(t * flapRate) * MathUtils.lerp(0.32, 0.75, flying) * (1 + flutter * 0.6) * (1 - this.perched * 0.85)
      : 0;
    rig.wings[0].rotation.y = -spread - flap;
    rig.wings[1].rotation.y = spread + flap;

    // ---------- glow ----------
    const pulse = animate ? Math.sin(t * 1.3) * 0.07 : Math.sin(t * 0.6) * 0.04;
    const glowMat = this.res.materials.glow;
    warm.copy(COLORS.glow).lerp(COLORS.glowWarm, directive.warmth);
    glowMat.color.copy(warm);
    glowMat.opacity = MathUtils.clamp((0.34 + pulse + flying * 0.08) * f.glow, 0.05, 0.6) * this.visible;
    rig.glow.scale.setScalar(0.2 + flying * 0.03);
    const body = this.res.materials.body;
    body.emissive.copy(COLORS.emerald).lerp(COLORS.glowWarm, directive.warmth * 0.12);
    body.emissiveIntensity = 0.16 + 0.1 * f.glow + pulse * 0.4;

    // the heart-shaped light
    const hm = this.res.materials.heartLight;
    hm.opacity = heart > 0 ? Math.sin(Math.PI * heart) * 0.85 : 0;
    rig.heart.visible = hm.opacity > 0.01;
    rig.heart.position.set(0, 0.058 + heart * 0.03, 0.01);
    rig.heart.scale.setScalar(1 + heart * 0.35);
    rig.heart.quaternion.copy(camera.quaternion);

    // ---------- root ----------
    const shown = popShown >= 0 ? popShown : easeInOut(MathUtils.clamp(this.visible, 0, 1));
    rig.root.position.copy(this.pos);
    rig.root.scale.setScalar(Math.max(0.0001, this.scale * shown));
    // Compiling the figure's materials on its first visible frame stalls the entrance by ~1 s,
    // so render it (at a vanishing size) for the first moments while it is still hidden.
    rig.root.visible = shown > 0.01 || ++this.frames < WARM_FRAMES;

    // ---------- light particles ----------
    if (animate && shown > 0.5) {
      if (this.flight && t >= this.trailAt) {
        this.trailAt = t + 0.05;
        this.emit(this.pos, 0.55, 0.55, 0.01);
      }
      if (!this.flight && t >= this.nextMoteAt) {
        this.nextMoteAt = t + rand(2.5, 5.5);
        if (!directive.reading && Math.random() < 0.7) this.emit(this.pos, 1.6, 0.5, 0.018);
      }
    }
    this.updateParticles(dt);

    this.link.flightIdle = !this.flight;

    // ---------- the DOM: control and speech bubble ----------
    this.writeDom(directive, camera, size, shown);
  }

  // ------------------------------------------------------------ resolving spots
  private resolve(
    key: SpotKey,
    camera: PerspectiveCamera,
    size: { width: number; height: number },
    directive: CorverdeDirective,
    reducedMotion: boolean,
  ) {
    const spot = SPOTS[key];
    const tg = this.target;
    if (spot.kind === "page") {
      const at = besidePage(spot.page, size.width, size.height, spot.gap);
      if (at) {
        this.screenToWorld(at.x, at.y, PAGE_DEPTH, camera, size, tg.position);
        const perPx = (2 * PAGE_DEPTH * Math.tan(MathUtils.degToRad(camera.fov / 2))) / size.height;
        tg.scale = (at.size * perPx) / BODY.width;
        const r = pageRect(spot.page, size.width, size.height);
        this.screenToWorld(r.x + r.width / 2, r.y + r.height / 2, 0.75, camera, size, tg.look);
        tg.perch = false;
        tg.hidden = false;
        tg.page = true;
        tg.hitShift = null;
        return;
      }
      this.resolveWorld(spot.fallback, camera, size, key, reducedMotion);
      return;
    }
    this.resolveWorld(spot, camera, size, key, reducedMotion);
  }

  private resolveWorld(
    spot: WorldSpot,
    camera: PerspectiveCamera,
    size: { width: number; height: number },
    spotKey?: SpotKey,
    reducedMotion?: boolean,
  ) {
    const tg = this.target;
    if (spotKey === "intro.greet") {
      introGreetWorldPosition(size.width, size.height, reducedMotion ?? false, camera, tg.position);
      tg.scale = spot.scale;
      tg.look.copy(camera.position);
      tg.perch = spot.perch;
      tg.hidden = false;
      tg.page = false;
      tg.hitShift = spot.hitShift ?? null;
      return;
    }
    const portrait = size.height >= size.width && spot.portrait !== undefined;
    const p = portrait ? spot.portrait! : spot.position;
    const perch = portrait ? (spot.portraitPerch ?? spot.perch) : spot.perch;
    tg.position.set(p[0], p[1], p[2]);
    tg.scale = portrait ? (spot.portraitScale ?? spot.scale) : spot.scale;
    if (perch) tg.position.y += BODY.halfHeight * tg.scale;
    if (spot.look === "camera") tg.look.copy(camera.position);
    else tg.look.set(spot.look[0], spot.look[1], spot.look[2]);
    tg.perch = perch;
    tg.hidden = spot.hidden ?? false;
    tg.page = false;
    tg.hitShift = spot.hitShift ?? null;
  }

  private screenToWorld(
    x: number,
    y: number,
    depth: number,
    camera: PerspectiveCamera,
    size: { width: number; height: number },
    out: Vector3,
  ) {
    camera.updateMatrixWorld();
    const nx = (x / size.width) * 2 - 1;
    const ny = 1 - (y / size.height) * 2;
    tmp.set(nx, ny, 0.5).unproject(camera).sub(camera.position);
    camera.getWorldDirection(camFwd);
    out.copy(camera.position).addScaledVector(tmp, depth / tmp.dot(camFwd));
  }

  // ------------------------------------------------------------ gestures and idle
  private startGesture(kind: Gesture | "land", seq: number, animate: boolean): boolean {
    if (!animate && !STILL_OK.has(kind)) return false;
    // a landing never interrupts a real gesture
    if (kind === "land" && this.gesture) return false;
    this.gesture = { kind, t: 0, seq, burst: false, dir: Math.random() < 0.5 ? 1 : -1 };
    this.idle = null;
    // the entrance pop drives the scale itself, so the slow fade-in must not fight it
    if (kind === "popIn") {
      this.visible = 1;
      this.link.popLanded = false;
    }
    return true;
  }

  private startIdle(directive: CorverdeDirective, animate: boolean) {
    const perched = this.perched > 0.5;
    let pool: Idle[];
    if (!animate) {
      pool = ["doubleBlink", "doze"];
    } else if (directive.atmosphere) {
      const sky: Record<NonNullable<CorverdeDirective["atmosphere"]>, Idle[]> = {
        snowy: ["reach", "reach", "doubleBlink", "swingFeet", "tilt"],
        rainy: ["reach", "lookAround", "doubleBlink", "swingFeet"],
        sunset: ["gazeDrift", "gazeDrift", "doubleBlink", "swingFeet"],
        starry: ["lookUp", "lookUp", "doubleBlink", "tilt"],
      };
      pool = sky[directive.atmosphere];
    } else {
      pool = ["doubleBlink", "lookAround", "tilt", "chase", "doze", "wave", "tinyBounce"];
      if (perched) pool.push("swingFeet", "swingFeet");
      else pool.push("closer", "spin", "upsideDown", "chase");
    }
    // close up, only calm variations: spins and flips are kept for the visitor's taps
    if (directive.closeUp) pool = ["doubleBlink", "lookAround", "tilt", "tinyBounce"];
    if (directive.expression === "sleepy") pool = ["doze", "doubleBlink"];
    const kind = pick(pool);
    // rare ones stay rare
    if ((kind === "upsideDown" || kind === "spin") && Math.random() < 0.6) return;
    const dir = new Vector3();
    if (kind === "closer") dir.copy(this.target.look).sub(this.pos).normalize();
    if (kind === "chase") {
      dir.set(Math.random() < 0.5 ? -1 : 1, rand(0.2, 0.6), rand(0, 0.4)).normalize();
      const at = tmp.copy(this.pos).addScaledVector(dir, 0.06 * this.scale);
      this.emit(at, IDLE_TIME.chase, 0.9, 0.012, dir);
    }
    this.idle = { kind, t: 0, dir };
  }

  // ------------------------------------------------------------ particles
  private emit(at: Vector3, life: number, bright: number, speed: number, dir?: Vector3) {
    const i = this.pNext;
    this.pNext = (i + 1) % PARTICLE_COUNT;
    const pos = this.res.geometries.particles.getAttribute("position") as BufferAttribute;
    const s = this.scale;
    pos.setXYZ(
      i,
      at.x + (Math.random() - 0.5) * BODY.width * 0.5 * s,
      at.y + (Math.random() - 0.5) * BODY.width * 0.5 * s,
      at.z + (Math.random() - 0.5) * BODY.width * 0.3 * s,
    );
    const v = dir ?? tmp.set(Math.random() - 0.5, 0.6 + Math.random() * 0.6, Math.random() - 0.5).normalize();
    this.pVel[i * 3] = v.x * speed * s;
    this.pVel[i * 3 + 1] = v.y * speed * s;
    this.pVel[i * 3 + 2] = v.z * speed * s;
    this.pLife[i] = life;
    this.pMax[i] = life;
    this.pBright[i] = bright;
    this.pAlive = true;
  }

  private burst(count: number, speed: number) {
    for (let n = 0; n < count; n++) {
      burstDir.set(Math.random() - 0.5, Math.random() * 0.8 + 0.1, Math.random() - 0.5).normalize();
      this.emit(this.pos, rand(0.7, 1.1), 0.85, speed * rand(0.5, 1), burstDir);
    }
  }

  private updateParticles(dt: number) {
    if (!this.pAlive) return;
    const geo = this.res.geometries.particles;
    const pos = geo.getAttribute("position") as BufferAttribute;
    const col = geo.getAttribute("color") as BufferAttribute;
    let alive = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      if (this.pLife[i] <= 0) {
        col.setXYZ(i, 0, 0, 0);
        continue;
      }
      this.pLife[i] = Math.max(0, this.pLife[i] - dt);
      alive = true;
      pos.setXYZ(
        i,
        pos.getX(i) + this.pVel[i * 3] * dt,
        pos.getY(i) + this.pVel[i * 3 + 1] * dt,
        pos.getZ(i) + this.pVel[i * 3 + 2] * dt,
      );
      const l = this.pLife[i] / this.pMax[i];
      // fades out quickly at the end, and in briefly at the start
      const a = Math.min(1, (1 - l) * 8) * l ** 1.4 * this.pBright[i];
      col.setXYZ(i, COLORS.glow.r * a, COLORS.glow.g * a, COLORS.glow.b * a);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    this.res.materials.particles.size = 0.011 * this.scale;
    this.pAlive = alive;
  }

  // ------------------------------------------------------------ DOM
  private writeDom(
    directive: CorverdeDirective,
    camera: PerspectiveCamera,
    size: { width: number; height: number },
    shown: number,
  ) {
    const { link } = this;
    const c = this.center.copy(this.rig.motion.position).multiplyScalar(this.scale).add(this.pos);
    camera.getWorldDirection(camFwd);
    const depth = tmp.copy(c).sub(camera.position).dot(camFwd);
    c.project(camera);
    const x = ((c.x + 1) / 2) * size.width;
    const y = ((1 - c.y) / 2) * size.height;
    const halfH = depth * Math.tan(MathUtils.degToRad(camera.fov / 2));
    const r = depth > 0 ? ((BODY.width / 2) * this.scale * shown * size.height) / (2 * halfH) : 0;
    this.screen.x = x;
    this.screen.y = y;
    this.radiusPx = r;

    const onScreen = depth > 0 && x > -r && x < size.width + r && y > -r && y < size.height + r;
    const reachable =
      onScreen && shown > 0.6 && !directive.reading && !this.target.hidden && !directive.introLock;
    link.reachable = reachable;

    const dom = this.dom;
    if (link.button !== dom.button) Object.assign(dom, freshDom(), { button: link.button, bubble: dom.bubble });
    if (link.bubble !== dom.bubble)
      Object.assign(dom, { bubble: link.bubble, bx: NaN, by: NaN, below: null, tail: NaN, bubbleShown: null });

    const button = link.button;
    if (button) {
      const d = Math.round(MathUtils.clamp(r * 2.6, link.minHit, directive.closeUp ? HIT_MAX_CLOSE_UP : HIT_MAX));
      // the touch target may sit a few px off the figure to stay clear of a neighbouring hotspot
      const [hx, hy] = this.target.hitShift ? hitShiftFor(this.target.hitShift, d, r, link.minHit) : NO_SHIFT;
      const bx = Math.round((x - d / 2 + hx) * 2) / 2;
      const by = Math.round((y - d / 2 + hy) * 2) / 2;
      if (bx !== dom.x || by !== dom.y || d !== dom.d) {
        button.style.transform = `translate3d(${bx}px, ${by}px, 0)`;
        if (d !== dom.d) {
          button.style.width = `${d}px`;
          button.style.height = `${d}px`;
        }
        dom.x = bx;
        dom.y = by;
        dom.d = d;
      }
      if (reachable !== dom.reachable) {
        dom.reachable = reachable;
        button.dataset.reachable = String(reachable);
        button.tabIndex = reachable ? 0 : -1;
        button.setAttribute("aria-hidden", String(!reachable));
      }
    }

    const bubble = link.bubble;
    if (bubble && link.bubbleSize.width > 0) {
      const focused = !(directive.spot === "home" || directive.spot.startsWith("intro"));
      const inset = directive.closeUp
        ? uiInsets(size.width, size.height, "companion")
        : focused
        ? uiInsets(size.width, size.height, true)
        : { top: 56, right: 0, bottom: size.height >= size.width ? 160 : 150 };
      const left = 12;
      const right = size.width - inset.right - 12;
      const top = Math.max(inset.top, 60);
      const bottom = size.height - inset.bottom - 12;
      const { width: bw, height: bh } = link.bubbleSize;
      const bx = Math.round(MathUtils.clamp(x - bw / 2, left, Math.max(left, right - bw)));
      let by = y - r - 12 - bh;
      let below = false;
      if (by < top) {
        by = y + r + 12;
        below = true;
      }
      by = Math.round(MathUtils.clamp(by, top, Math.max(top, bottom - bh)));
      const tail = Math.round(MathUtils.clamp(x - bx, 16, bw - 16));
      if (bx !== dom.bx || by !== dom.by) {
        bubble.style.transform = `translate3d(${bx}px, ${by}px, 0)`;
        dom.bx = bx;
        dom.by = by;
      }
      if (below !== dom.below) {
        dom.below = below;
        bubble.dataset.below = String(below);
      }
      if (tail !== dom.tail) {
        dom.tail = tail;
        bubble.style.setProperty("--tail", `${tail}px`);
      }
      const showBubble = onScreen || link.speechActive;
      if (showBubble !== dom.bubbleShown) {
        dom.bubbleShown = showBubble;
        bubble.dataset.shown = String(showBubble);
      }
    }
  }

}

const NO_SHIFT: [number, number] = [0, 0];
const WARM_FRAMES = 60;

/** What was last written to the DOM; NaN / null force the next write. */
const freshDom = () => ({
  button: null as HTMLButtonElement | null,
  bubble: null as HTMLDivElement | null,
  x: NaN,
  y: NaN,
  d: NaN,
  reachable: null as boolean | null,
  bx: NaN,
  by: NaN,
  below: null as boolean | null,
  tail: NaN,
  bubbleShown: null as boolean | null,
});

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

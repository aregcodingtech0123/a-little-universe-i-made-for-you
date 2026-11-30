import { seededRandom } from "@/lib/textures";
import { FAR_PLANE, NEAR_PLANE, planeMapper, type PlaneMapper } from "../exteriorLayout";
import { ellipse, glow, makeCanvas, toTexture, type Ctx } from "../paint";

/**
 * Rainy Night: a narrow old-town street seen from an upstairs window. The street
 * recedes towards a small café-bookshop that closes its far end, inside the lower-left
 * pane (clear of both window bars on every viewport). Wet cobblestones mirror the
 * lamps and lit windows. All coordinates are world metres on the far / near plane.
 */

type P = readonly [number, number];
type Line = readonly [P, P];

const yAt = (l: Line, x: number) => l[0][1] + ((l[1][1] - l[0][1]) * (x - l[0][0])) / (l[1][0] - l[0][0]);
const xAt = (l: Line, y: number) => l[0][0] + ((l[1][0] - l[0][0]) * (y - l[0][1])) / (l[1][1] - l[0][1]);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The café facade, frontal, at the end of the street. */
const CAFE = { x0: -1.5, x1: -0.94, base: 1.14, ground: 1.38, upper: 1.6, top: 1.74 };

/** Street walls: floor (where facades meet the pavement) and eave lines, far end first. */
const LEFT = { floor: [[-1.5, 1.14], [-2.25, 0.45]] as Line, eave: [[-1.5, 1.74], [-2.25, 3.05]] as Line };
const RIGHT = { floor: [[-0.94, 1.14], [0.75, 0.35]] as Line, eave: [[-0.94, 1.74], [0.75, 3.0]] as Line };

/** Puddles on the street (centre, radii). Ripples are animated on the first two. */
export const RAINY_PUDDLES = [
  { x: -1.22, y: 1.0, rx: 0.1, ry: 0.016 },
  { x: -0.55, y: 0.84, rx: 0.14, ry: 0.026 },
  { x: -1.42, y: 0.87, rx: 0.12, ry: 0.022 },
] as const;

type Wall = typeof LEFT;

/** x along a wall for a perspective parameter s (0 = far end at the café, 1 = near edge). */
function wallX(wall: Wall, s: number) {
  const k = s / (s + 3 * (1 - s));
  return lerp(wall.floor[0][0], wall.floor[1][0], k);
}

/** y on a wall at x, for height fraction f (0 = pavement, 1 = full wall height). */
function wallY(wall: Wall, x: number, f: number) {
  return lerp(yAt(wall.floor, x), yAt(wall.eave, x), f);
}

function wallQuad(ctx: Ctx, M: PlaneMapper, wall: Wall, s0: number, s1: number, f0: number, f1: number) {
  const xa = wallX(wall, s0);
  const xb = wallX(wall, s1);
  ctx.beginPath();
  ctx.moveTo(M.x(xa), M.y(wallY(wall, xa, f0)));
  ctx.lineTo(M.x(xb), M.y(wallY(wall, xb, f0)));
  ctx.lineTo(M.x(xb), M.y(wallY(wall, xb, f1)));
  ctx.lineTo(M.x(xa), M.y(wallY(wall, xa, f1)));
  ctx.closePath();
}

const LIT = "255,196,120";

interface Townhouse {
  s0: number;
  s1: number;
  /** Fraction of the full wall height this house reaches. */
  h: number;
  color: string;
  /** Lit state of [floor][column] windows, floors bottom-up from the first floor. */
  lit: number[][];
  balcony?: boolean;
  flowers?: boolean;
  shop?: boolean;
  chimney?: boolean;
}

function townhouse(ctx: Ctx, M: PlaneMapper, wall: Wall, t: Townhouse, reflections: Light[]) {
  // facade
  ctx.fillStyle = t.color;
  wallQuad(ctx, M, wall, t.s0, t.s1, 0, t.h);
  ctx.fill();
  // darker towards the eaves, out of reach of the street lamps
  const xm = wallX(wall, (t.s0 + t.s1) / 2);
  const shade = ctx.createLinearGradient(0, M.y(wallY(wall, xm, t.h)), 0, M.y(wallY(wall, xm, 0)));
  shade.addColorStop(0, "rgba(4,7,14,0.55)");
  shade.addColorStop(0.7, "rgba(4,7,14,0.1)");
  shade.addColorStop(1, "rgba(4,7,14,0.25)");
  ctx.fillStyle = shade;
  wallQuad(ctx, M, wall, t.s0, t.s1, 0, t.h);
  ctx.fill();
  // cornice and roof edge
  ctx.fillStyle = "#0b0f18";
  wallQuad(ctx, M, wall, t.s0, t.s1, t.h - 0.035, t.h + 0.02);
  ctx.fill();
  if (t.chimney) {
    const cs = lerp(t.s0, t.s1, 0.7);
    ctx.fillStyle = "#0d121c";
    wallQuad(ctx, M, wall, cs, cs + (t.s1 - t.s0) * 0.12, t.h, t.h + 0.09);
    ctx.fill();
  }
  // party-wall line between houses
  ctx.strokeStyle = "rgba(6,9,16,0.7)";
  ctx.lineWidth = Math.max(1, M.s(0.006));
  const xe = wallX(wall, t.s1);
  ctx.beginPath();
  ctx.moveTo(M.x(xe), M.y(wallY(wall, xe, 0)));
  ctx.lineTo(M.x(xe), M.y(wallY(wall, xe, t.h)));
  ctx.stroke();

  const span = t.s1 - t.s0;
  const cols: [number, number][] = [
    [t.s0 + span * 0.2, t.s0 + span * 0.42],
    [t.s0 + span * 0.58, t.s0 + span * 0.8],
  ];
  const floors: [number, number][] = [
    [0.4, 0.56],
    [0.66, 0.8],
  ];
  // ground floor: a shop window or a door
  if (t.shop) {
    const [a, b] = [t.s0 + span * 0.18, t.s0 + span * 0.62];
    ctx.fillStyle = `rgba(${LIT},0.72)`;
    wallQuad(ctx, M, wall, a, b, 0.07 * t.h, 0.27 * t.h);
    ctx.fill();
    const x = wallX(wall, (a + b) / 2);
    reflections.push({ x, y: wallY(wall, x, 0), w: Math.abs(wallX(wall, b) - wallX(wall, a)) * 0.6, a: 0.28 });
    glow(ctx, M.x(x), M.y(wallY(wall, x, 0.17 * t.h)), M.s(Math.abs(wallX(wall, b) - wallX(wall, a)) * 0.9), LIT, 0.18);
  }
  ctx.fillStyle = "#0a0e17";
  wallQuad(ctx, M, wall, t.s0 + span * 0.7, t.s0 + span * 0.84, 0, 0.24 * t.h);
  ctx.fill();

  floors.forEach(([f0, f1], fi) => {
    cols.forEach(([a, b], ci) => {
      const lit = t.lit[fi]?.[ci] ?? 0;
      const fa = f0 * t.h;
      const fb = f1 * t.h;
      // frame
      ctx.fillStyle = "#3c3634";
      wallQuad(ctx, M, wall, a - span * 0.015, b + span * 0.015, fa - 0.01, fb + 0.01);
      ctx.fill();
      if (lit > 0) {
        ctx.fillStyle = `rgba(${LIT},${0.55 + 0.4 * lit})`;
        wallQuad(ctx, M, wall, a, b, fa, fb);
        ctx.fill();
        const x = wallX(wall, (a + b) / 2);
        glow(ctx, M.x(x), M.y(wallY(wall, x, (fa + fb) / 2)), M.s(Math.abs(wallX(wall, b) - wallX(wall, a)) * 1.6), LIT, 0.2 * lit);
        reflections.push({ x, y: wallY(wall, x, 0), w: Math.abs(wallX(wall, b) - wallX(wall, a)) * 0.5, a: 0.1 * lit });
      } else {
        ctx.fillStyle = "#0b1019";
        wallQuad(ctx, M, wall, a, b, fa, fb);
        ctx.fill();
      }
      // muntin
      ctx.fillStyle = "rgba(40,34,32,0.9)";
      const xm2 = (a + b) / 2;
      wallQuad(ctx, M, wall, xm2 - span * 0.008, xm2 + span * 0.008, fa, fb);
      ctx.fill();
      if (t.flowers && fi === 0) {
        ctx.fillStyle = "#3a2418";
        wallQuad(ctx, M, wall, a - span * 0.02, b + span * 0.02, fa - 0.045, fa - 0.015);
        ctx.fill();
        for (let i = 0; i < 5; i++) {
          const s = lerp(a, b, (i + 0.5) / 5);
          const x = wallX(wall, s);
          const y = wallY(wall, x, fa - 0.01);
          const r = Math.max(1.2, M.s(Math.abs(wallX(wall, b) - wallX(wall, a)) * 0.08));
          ellipse(ctx, M.x(x), M.y(y), r, r, i % 2 ? "#9e4446" : "#3e5d3c");
        }
      }
    });
    if (t.balcony && fi === 0) {
      const fa = f0 * t.h;
      ctx.fillStyle = "#0a0d14";
      wallQuad(ctx, M, wall, t.s0 + span * 0.12, t.s0 + span * 0.88, fa - 0.06, fa - 0.045);
      ctx.fill();
      wallQuad(ctx, M, wall, t.s0 + span * 0.12, t.s0 + span * 0.88, fa + 0.04, fa + 0.05);
      ctx.fill();
      for (let i = 0; i <= 10; i++) {
        const s = lerp(t.s0 + span * 0.12, t.s0 + span * 0.88, i / 10);
        wallQuad(ctx, M, wall, s, s + span * 0.008, fa - 0.06, fa + 0.045);
        ctx.fill();
      }
    }
  });
}

interface Light {
  x: number;
  /** Pavement height under the light, where its reflection starts. */
  y: number;
  w: number;
  a: number;
}

/** A traditional lantern: post, base, glowing cage and cap. `s` scales it with distance. */
function lantern(ctx: Ctx, M: PlaneMapper, x: number, baseY: number, h: number, strength: number, s = h / 0.4) {
  const headY = baseY + h;
  ctx.fillStyle = "#0b0f17";
  ctx.fillRect(M.x(x - 0.007 * s), M.y(headY - 0.03 * s), M.s(0.014 * s), M.s(h - 0.03 * s));
  ctx.fillRect(M.x(x - 0.014 * s), M.y(baseY + 0.04 * s), M.s(0.028 * s), M.s(0.04 * s));
  // cage
  const cw = 0.05 * s;
  const ch = 0.07 * s;
  glow(ctx, M.x(x), M.y(headY + ch * 0.45), M.s(0.16 * s), "255,200,135", 0.45 * strength, 0.2);
  ctx.fillStyle = "#ffd08c";
  ctx.beginPath();
  ctx.moveTo(M.x(x - cw * 0.5), M.y(headY + ch));
  ctx.lineTo(M.x(x + cw * 0.5), M.y(headY + ch));
  ctx.lineTo(M.x(x + cw * 0.36), M.y(headY));
  ctx.lineTo(M.x(x - cw * 0.36), M.y(headY));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#0b0f17";
  ctx.fillRect(M.x(x - 0.003 * s), M.y(headY + ch), M.s(0.006 * s), M.s(ch));
  ctx.beginPath();
  ctx.moveTo(M.x(x - cw * 0.65), M.y(headY + ch));
  ctx.lineTo(M.x(x), M.y(headY + ch + 0.035 * s));
  ctx.lineTo(M.x(x + cw * 0.65), M.y(headY + ch));
  ctx.closePath();
  ctx.fill();
}

/** Broken, shimmering reflection streak on wet stones, below a light. */
function reflection(ctx: Ctx, M: PlaneMapper, l: Light, length: number, rand: () => number) {
  const prev = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = "lighter";
  const n = 22;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const y = l.y - t * length;
    const w = l.w * (0.6 + rand() * 0.6) * (1 - t * 0.4);
    ctx.fillStyle = `rgba(${LIT},${l.a * (1 - t) * (0.5 + rand() * 0.5)})`;
    ctx.fillRect(M.x(l.x - w / 2 + (rand() - 0.5) * l.w * 0.3), M.y(y), M.s(w), Math.max(1, M.s(length / n) * 0.55));
  }
  ctx.globalCompositeOperation = prev;
}

function rainyFar(width: number, height: number) {
  const { canvas, ctx } = makeCanvas(width, height);
  const M = planeMapper(FAR_PLANE, width, height);
  const rand = seededRandom(41);

  // sky: deep navy with rain haze, lighter low over the town
  const sky = ctx.createLinearGradient(0, 0, 0, M.y(1.1));
  sky.addColorStop(0, "#050913");
  sky.addColorStop(0.45, "#0b1222");
  sky.addColorStop(0.8, "#162034");
  sky.addColorStop(1, "#1f2a3e");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 8; i++) {
    const cx = M.x(-2 + rand() * 2.6);
    const cy = M.y(2.0 + rand() * 1.0);
    ctx.save();
    ctx.setTransform(1, 0, 0, 0.4, 0, cy * 0.6);
    glow(ctx, cx, cy, M.s(0.5 + rand() * 0.4), "90,105,135", 0.05);
    ctx.restore();
  }
  // warm town glow behind the café
  glow(ctx, M.x(-1.22), M.y(1.75), M.s(0.7), "200,150,110", 0.1, 0.3);

  // distant rooftops and a spire, lost in the rain
  ctx.fillStyle = "#222c40";
  ctx.beginPath();
  ctx.moveTo(M.x(-1.7), M.y(1.6));
  const roofs: P[] = [
    [-1.62, 1.79],
    [-1.5, 1.82],
    [-1.43, 1.8],
    [-1.34, 1.84],
    [-1.2, 1.81],
    [-1.12, 1.8],
    [-1.105, 1.88],
    [-1.09, 1.8],
    [-0.98, 1.83],
    [-0.86, 1.78],
  ];
  for (const [x, y] of roofs) ctx.lineTo(M.x(x), M.y(y));
  ctx.lineTo(M.x(-0.8), M.y(1.6));
  ctx.closePath();
  ctx.fill();
  const mist = ctx.createLinearGradient(0, M.y(1.9), 0, M.y(1.7));
  mist.addColorStop(0, "rgba(120,135,165,0)");
  mist.addColorStop(1, "rgba(120,135,165,0.16)");
  ctx.fillStyle = mist;
  ctx.fillRect(0, M.y(1.9), width, M.s(0.25));

  const lights: Light[] = [];

  // ── the café-bookshop closing the street ──
  const c = CAFE;
  const cw = c.x1 - c.x0;
  ctx.fillStyle = "#2c3140";
  ctx.fillRect(M.x(c.x0), M.y(c.upper), M.s(cw), M.s(c.upper - c.ground));
  ctx.fillStyle = "#1d2230";
  ctx.fillRect(M.x(c.x0), M.y(c.ground), M.s(cw), M.s(c.ground - c.base));
  // mansard roof with a lit dormer
  ctx.fillStyle = "#151a26";
  ctx.beginPath();
  ctx.moveTo(M.x(c.x0 - 0.015), M.y(c.upper));
  ctx.lineTo(M.x(c.x0 + 0.05), M.y(c.top));
  ctx.lineTo(M.x(c.x1 - 0.05), M.y(c.top));
  ctx.lineTo(M.x(c.x1 + 0.015), M.y(c.upper));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = `rgba(${LIT},0.6)`;
  ctx.fillRect(M.x(-1.245), M.y(1.7), M.s(0.05), M.s(0.06));
  ctx.fillStyle = "#151a26";
  ctx.fillRect(M.x(-1.08), M.y(1.82), M.s(0.04), M.s(0.1));
  // shop windows: warm, with shelves of books inside
  for (const x0 of [-1.46, -1.13]) {
    const g = ctx.createLinearGradient(0, M.y(1.33), 0, M.y(1.17));
    g.addColorStop(0, "#ffd99a");
    g.addColorStop(1, "#f0a95e");
    ctx.fillStyle = g;
    ctx.fillRect(M.x(x0), M.y(1.33), M.s(0.15), M.s(0.16));
    ctx.fillStyle = "rgba(90,52,30,0.55)";
    for (const sy of [1.2, 1.245, 1.29]) ctx.fillRect(M.x(x0 + 0.01), M.y(sy), M.s(0.13), Math.max(1, M.s(0.006)));
    for (let i = 0; i < 10; i++) {
      const bx = x0 + 0.012 + i * 0.012;
      ctx.fillStyle = ["rgba(120,60,45,0.5)", "rgba(60,80,60,0.5)", "rgba(70,60,90,0.45)"][i % 3];
      ctx.fillRect(M.x(bx), M.y(1.24 + (i % 2) * 0.005), M.s(0.008), M.s(0.035));
    }
    ctx.fillStyle = "#2a1f1a";
    ctx.fillRect(M.x(x0 + 0.073), M.y(1.33), Math.max(1, M.s(0.006)), M.s(0.16));
    lights.push({ x: x0 + 0.075, y: c.base, w: 0.12, a: 0.32 });
  }
  glow(ctx, M.x(-1.22), M.y(1.24), M.s(0.42), LIT, 0.22, 0.3);
  // door with a warm glass panel
  ctx.fillStyle = "#3a2418";
  ctx.fillRect(M.x(-1.255), M.y(1.33), M.s(0.07), M.s(0.19));
  ctx.fillStyle = `rgba(${LIT},0.8)`;
  ctx.fillRect(M.x(-1.243), M.y(1.31), M.s(0.046), M.s(0.07));
  // striped awning, softly scalloped
  const aw0 = c.x0 - 0.01;
  const aw1 = c.x1 + 0.01;
  const stripes = 9;
  for (let i = 0; i < stripes; i++) {
    const x = aw0 + ((aw1 - aw0) * i) / stripes;
    ctx.fillStyle = i % 2 ? "#c2ad88" : "#7e3f37";
    ctx.beginPath();
    ctx.moveTo(M.x(x), M.y(1.395));
    ctx.lineTo(M.x(x + (aw1 - aw0) / stripes), M.y(1.395));
    ctx.lineTo(M.x(x + (aw1 - aw0) / stripes), M.y(1.348));
    ctx.quadraticCurveTo(M.x(x + (aw1 - aw0) / stripes / 2), M.y(1.33), M.x(x), M.y(1.348));
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "rgba(10,8,12,0.35)";
  ctx.fillRect(M.x(aw0), M.y(1.395), M.s(aw1 - aw0), M.s(0.012));
  // sign board (no lettering) with a gilded edge
  ctx.fillStyle = "#1b2a24";
  ctx.fillRect(M.x(-1.36), M.y(1.445), M.s(0.28), M.s(0.04));
  ctx.strokeStyle = "rgba(201,164,106,0.85)";
  ctx.lineWidth = Math.max(1, M.s(0.004));
  ctx.strokeRect(M.x(-1.355), M.y(1.44), M.s(0.27), M.s(0.03));
  // upper windows, one lit with a flower box
  for (const [x0, lit] of [
    [-1.43, 1],
    [-1.11, 0],
  ] as const) {
    ctx.fillStyle = lit ? `rgba(${LIT},0.85)` : "#0c111a";
    ctx.fillRect(M.x(x0), M.y(1.56), M.s(0.1), M.s(0.1));
    ctx.fillStyle = "#2a2422";
    ctx.fillRect(M.x(x0 + 0.047), M.y(1.56), Math.max(1, M.s(0.006)), M.s(0.1));
    if (lit) glow(ctx, M.x(x0 + 0.05), M.y(1.51), M.s(0.12), LIT, 0.22);
    ctx.fillStyle = "#3a2418";
    ctx.fillRect(M.x(x0 - 0.008), M.y(1.462), M.s(0.116), M.s(0.02));
    for (let i = 0; i < 6; i++) ellipse(ctx, M.x(x0 + 0.005 + i * 0.018), M.y(1.468), M.s(0.009), M.s(0.009), i % 2 ? "#a24a48" : "#456541");
  }

  // ── the street: pavements, then cobblestones ──
  const road = [LEFT.floor, RIGHT.floor] as const;
  const walkW = (y: number) => 0.02 + 0.14 * Math.max(0, (c.base - y) / (c.base + 0.3));
  ctx.fillStyle = "#1e2531";
  ctx.beginPath();
  ctx.moveTo(M.x(xAt(road[0], c.base)), M.y(c.base));
  ctx.lineTo(M.x(xAt(road[1], c.base)), M.y(c.base));
  ctx.lineTo(M.x(xAt(road[1], M.bottom)), M.y(M.bottom));
  ctx.lineTo(M.x(xAt(road[0], M.bottom)), M.y(M.bottom));
  ctx.closePath();
  ctx.fill();
  // cobbles in perspective rows, staggered, wet sheen on their upper edges
  const rows = 48;
  const tones = ["#1b2230", "#212938", "#181e2b", "#252e3d", "#1e2534"];
  const radius = typeof ctx.roundRect === "function";
  for (let k = 0; k < rows; k++) {
    const yTop = c.base - 1.44 * (k / rows) ** 1.7;
    const yBot = c.base - 1.44 * ((k + 1) / rows) ** 1.7;
    const rh = yTop - yBot;
    const ym = (yTop + yBot) / 2;
    const xl = xAt(road[0], ym) + walkW(ym);
    const xr = xAt(road[1], ym) - walkW(ym);
    const sw = rh * 1.8;
    const gap = rh * 0.14;
    let x = xl - (k % 2 ? sw / 2 : 0);
    while (x < xr) {
      const w = sw * (0.85 + rand() * 0.3);
      const a = Math.max(x, xl);
      const b = Math.min(x + w, xr);
      if (b - a > gap * 2) {
        ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
        const px = M.x(a + gap);
        const py = M.y(yTop - gap);
        const pw = M.s(b - a - gap * 2);
        const ph = Math.max(1, M.s(rh - gap * 2));
        if (radius) {
          ctx.beginPath();
          ctx.roundRect(px, py, pw, ph, Math.min(pw, ph) * 0.35);
          ctx.fill();
        } else ctx.fillRect(px, py, pw, ph);
        ctx.fillStyle = "rgba(125,145,180,0.16)";
        ctx.fillRect(px + pw * 0.15, py, pw * 0.7, Math.max(1, ph * 0.18));
      }
      x += w;
    }
  }
  // pavements with a curb highlight
  for (const [side, sign] of [
    [road[0], 1],
    [road[1], -1],
  ] as const) {
    ctx.fillStyle = "#252c39";
    ctx.beginPath();
    ctx.moveTo(M.x(xAt(side, c.base)), M.y(c.base));
    for (let y = c.base; y >= M.bottom - 0.01; y -= 0.05) ctx.lineTo(M.x(xAt(side, y) + sign * walkW(y)), M.y(y));
    ctx.lineTo(M.x(xAt(side, M.bottom)), M.y(M.bottom));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(140,155,185,0.25)";
    ctx.lineWidth = Math.max(1, M.s(0.004));
    ctx.beginPath();
    for (let y = c.base; y >= M.bottom - 0.01; y -= 0.05) {
      const px = M.x(xAt(side, y) + sign * walkW(y));
      if (y === c.base) ctx.moveTo(px, M.y(y));
      else ctx.lineTo(px, M.y(y));
    }
    ctx.stroke();
  }
  // wet sheen: the sky mirrored faintly, strongest far away
  const sheen = ctx.createLinearGradient(0, M.y(c.base), 0, M.y(0.4));
  sheen.addColorStop(0, "rgba(110,125,160,0.2)");
  sheen.addColorStop(1, "rgba(110,125,160,0.02)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, M.y(c.base), width, M.s(c.base - 0.4));
  // warm spill from the café onto the street
  ctx.save();
  ctx.setTransform(1, 0, 0, 0.3, 0, M.y(1.1) * 0.7);
  glow(ctx, M.x(-1.22), M.y(1.1), M.s(0.4), LIT, 0.28, 0.3);
  ctx.restore();

  // ── facades on both sides of the street ──
  const left: Townhouse[] = [
    { s0: 0, s1: 0.45, h: 0.96, color: "#2b2833", lit: [[0, 1], [0, 0]], flowers: true },
    { s0: 0.45, s1: 1, h: 0.9, color: "#232a37", lit: [[1, 0], [0, 1]] },
  ];
  const right: Townhouse[] = [
    { s0: 0, s1: 0.34, h: 0.9, color: "#262d3c", lit: [[1, 0], [0, 0]], shop: true, chimney: true },
    { s0: 0.34, s1: 0.66, h: 1, color: "#342a2b", lit: [[0, 1], [1, 0]], balcony: true },
    { s0: 0.66, s1: 1, h: 0.93, color: "#2a3140", lit: [[1, 0], [0, 0]], flowers: true, chimney: true },
  ];
  for (const t of left) townhouse(ctx, M, LEFT, t, lights);
  for (const t of right) townhouse(ctx, M, RIGHT, t, lights);

  // street lamps along the pavements (the nearest one stands on the near plane)
  const lamps: [number, Wall, number][] = [
    [-0.5, RIGHT, 1],
    [-1.63, LEFT, 0.85],
  ];
  for (const [x, wall, strength] of lamps) {
    const base = yAt(wall.floor, x) + 0.015;
    const h = (yAt(wall.eave, x) - yAt(wall.floor, x)) * 0.34;
    lantern(ctx, M, x, base, h, strength);
    lights.push({ x, y: base, w: 0.05, a: 0.42 * strength });
    ctx.save();
    ctx.setTransform(1, 0, 0, 0.28, 0, M.y(base) * 0.72);
    glow(ctx, M.x(x), M.y(base), M.s(h * 0.8), "255,190,120", 0.22 * strength, 0.3);
    ctx.restore();
  }

  // reflections in the wet street, then puddles that mirror more strongly
  for (const l of lights) reflection(ctx, M, l, Math.min(0.55, 0.12 + (c.base - l.y) * 0.9 + 0.15), rand);
  for (const p of RAINY_PUDDLES) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(M.x(p.x), M.y(p.y), M.s(p.rx), M.s(p.ry), 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "rgba(10,15,28,0.7)";
    ctx.fillRect(M.x(p.x - p.rx), M.y(p.y + p.ry), M.s(p.rx * 2), M.s(p.ry * 2));
    ctx.fillStyle = "rgba(60,75,105,0.35)";
    ctx.fillRect(M.x(p.x - p.rx), M.y(p.y + p.ry), M.s(p.rx * 2), M.s(p.ry * 0.7));
    for (const l of lights) {
      if (Math.abs(l.x - p.x) < p.rx + 0.05) glow(ctx, M.x(l.x), M.y(p.y), M.s(p.rx * 0.6), LIT, l.a * 1.2, 0.3);
    }
    ctx.restore();
    ctx.strokeStyle = "rgba(150,165,195,0.22)";
    ctx.lineWidth = Math.max(1, M.s(0.003));
    ctx.beginPath();
    ctx.ellipse(M.x(p.x), M.y(p.y), M.s(p.rx), M.s(p.ry), 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }

  // a veil of rain haze over everything, thicker in the distance
  const haze = ctx.createLinearGradient(0, M.y(1.9), 0, M.y(1.0));
  haze.addColorStop(0, "rgba(110,125,155,0.03)");
  haze.addColorStop(0.5, "rgba(110,125,155,0.09)");
  haze.addColorStop(1, "rgba(110,125,155,0.02)");
  ctx.fillStyle = haze;
  ctx.fillRect(M.x(-1.7), M.y(1.9), M.s(1.0), M.s(0.9));

  return toTexture(canvas);
}

/** The nearest street lamp, standing on the near plane at the right edge of the view. */
function rainyNear(width: number, height: number) {
  const { canvas, ctx } = makeCanvas(width, height);
  const M = planeMapper(NEAR_PLANE, width, height);
  lantern(ctx, M, 0.05, M.bottom, 1.95 - M.bottom, 1, 1.7);
  // wet rim on the post
  ctx.fillStyle = "rgba(150,165,195,0.35)";
  ctx.fillRect(M.x(0.05 + 0.009), M.y(1.9), Math.max(1, M.s(0.005)), M.s(1.9 - M.bottom));
  // hanging flower basket on the post
  ellipse(ctx, M.x(0.05), M.y(1.55), M.s(0.06), M.s(0.04), "#141a16");
  for (let i = 0; i < 7; i++) {
    ellipse(ctx, M.x(0.008 + i * 0.014), M.y(1.58 + (i % 2) * 0.01), M.s(0.012), M.s(0.012), i % 2 ? "#7d3436" : "#2f4630");
  }
  return toTexture(canvas);
}

export function createRainyStreetTextures(farWidth: number, farHeight: number, nearSize: number) {
  return { far: rainyFar(farWidth, farHeight), near: rainyNear(nearSize, nearSize) };
}

/** Thin elliptical ring for puddle ripples (white; faded by instance colour). */
export function createRippleRingSprite() {
  const { canvas, ctx } = makeCanvas(64, 32);
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(32, 16, 29, 13, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath();
  ctx.ellipse(32, 16, 22, 9, 0, 0, Math.PI * 2);
  ctx.stroke();
  return toTexture(canvas);
}

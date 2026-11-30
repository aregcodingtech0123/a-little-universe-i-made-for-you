import { RepeatWrapping } from "three";
import { seededRandom } from "@/lib/textures";
import { FAR_PLANE, NEAR_PLANE, planeMapper, type PlaneMapper } from "../exteriorLayout";
import { ellipse, glow, makeCanvas, pine, toTexture, type Ctx } from "../paint";

/**
 * Starry Night: layered mountains above a still lake. The main peak stands in the
 * upper-left pane, a crescent moon in the upper-right pane, and the moon's broken
 * reflection runs down the lake in the lower-right pane.
 */

export const LAKE_SHORE = 1.45;
export const MOON = { x: -0.35, y: 2.42, r: 0.085 } as const;
/** Box (far plane, metres) of the animated shimmer on the moon's reflection. */
export const MOON_PATH_RECT = { cx: MOON.x, cy: 1.08, w: 0.5, h: 0.74 } as const;

type Pt = readonly [number, number];

/** Mountain ridges, far to near. Peaks are local maxima. */
const FAR_RIDGE: Pt[] = [
  [-2.3, 1.62],
  [-2.0, 1.78],
  [-1.85, 1.7],
  [-1.62, 1.86],
  [-1.45, 1.74],
  [-1.0, 1.8],
  [-0.7, 1.68],
  [-0.45, 1.84],
  [-0.2, 1.72],
  [0.1, 1.88],
  [0.4, 1.74],
  [0.8, 1.8],
];
const MID_RIDGE: Pt[] = [
  [-2.3, 1.55],
  [-1.95, 1.7],
  [-1.7, 1.95],
  [-1.48, 2.1],
  [-1.25, 2.26],
  [-1.08, 2.08],
  [-0.92, 2.0],
  [-0.7, 1.72],
  [-0.5, 1.62],
  [-0.25, 1.7],
  [-0.05, 1.82],
  [0.2, 1.68],
  [0.45, 1.6],
  [0.8, 1.66],
];
const NEAR_HILLS: Pt[] = [
  [-2.3, 1.5],
  [-1.9, 1.56],
  [-1.6, 1.53],
  [-1.35, 1.58],
  [-1.1, 1.5],
  [-0.8, 1.47],
  [-0.5, 1.49],
  [-0.2, 1.53],
  [0.1, 1.5],
  [0.4, 1.56],
  [0.8, 1.5],
];

/** Lowest sky height (far plane y) at x, i.e. the top of the mountains, for star placement. */
export function skylineAt(x: number) {
  const top = (ridge: Pt[]) => {
    for (let i = 0; i < ridge.length - 1; i++) {
      const [x0, y0] = ridge[i];
      const [x1, y1] = ridge[i + 1];
      if (x >= x0 && x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
    return LAKE_SHORE;
  };
  return Math.max(top(FAR_RIDGE), top(MID_RIDGE));
}

function ridge(ctx: Ctx, M: PlaneMapper, pts: Pt[], body: string, lit: string | null, base: number) {
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(M.x(pts[0][0]), M.y(base));
  for (const [x, y] of pts) ctx.lineTo(M.x(x), M.y(y));
  ctx.lineTo(M.x(pts[pts.length - 1][0]), M.y(base));
  ctx.closePath();
  ctx.fill();
  if (!lit) return;
  // moonlit facets on the right-hand slopes of each peak (the moon is up and to the right)
  ctx.fillStyle = lit;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i];
    if (py <= pts[i - 1][1] || py <= pts[i + 1][1]) continue;
    const [nx, ny] = pts[i + 1];
    ctx.beginPath();
    ctx.moveTo(M.x(px), M.y(py));
    ctx.lineTo(M.x(nx), M.y(ny));
    ctx.lineTo(M.x(px + (nx - px) * 0.3), M.y(base + (py - base) * 0.35));
    ctx.closePath();
    ctx.fill();
  }
}

function mountains(ctx: Ctx, M: PlaneMapper, rand: () => number) {
  ridge(ctx, M, FAR_RIDGE, "#161f48", "#2a3970", LAKE_SHORE);
  const haze = ctx.createLinearGradient(0, M.y(1.75), 0, M.y(LAKE_SHORE));
  haze.addColorStop(0, "rgba(80,96,150,0)");
  haze.addColorStop(1, "rgba(80,96,150,0.16)");
  ctx.fillStyle = haze;
  ctx.fillRect(0, M.y(1.75), M.width, M.y(LAKE_SHORE) - M.y(1.75));
  ridge(ctx, M, MID_RIDGE, "#090e27", "#1c2961", LAKE_SHORE);
  // moonlit snow on the main peak
  // (cap follows both ridge lines down from the summit, with a ragged lower edge)
  const cap = (pts: Pt[], fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(M.x(x), M.y(y)) : ctx.moveTo(M.x(x), M.y(y))));
    ctx.closePath();
    ctx.fill();
  };
  cap(
    [
      [-1.25, 2.26],
      [-1.3075, 2.22],
      [-1.285, 2.205],
      [-1.27, 2.215],
      [-1.25, 2.19],
    ],
    "rgba(120,136,190,0.85)",
  );
  cap(
    [
      [-1.25, 2.26],
      [-1.25, 2.19],
      [-1.235, 2.2],
      [-1.22, 2.185],
      [-1.2075, 2.215],
    ],
    "rgba(170,184,228,0.92)",
  );
  const haze2 = ctx.createLinearGradient(0, M.y(1.62), 0, M.y(LAKE_SHORE));
  haze2.addColorStop(0, "rgba(70,86,140,0)");
  haze2.addColorStop(1, "rgba(70,86,140,0.14)");
  ctx.fillStyle = haze2;
  ctx.fillRect(0, M.y(1.62), M.width, M.y(LAKE_SHORE) - M.y(1.62));
  ridge(ctx, M, NEAR_HILLS, "#0a1027", null, LAKE_SHORE - 0.01);
  // tiny pines along the left shore
  for (let x = -2.2; x < -1.05; x += 0.022 + rand() * 0.03) {
    const by = skylineNear(x) - 0.01;
    pine(ctx, M, x, by, 0.04 + rand() * 0.05, 0.025 + rand() * 0.015, { body: "#080d22", snow: null, rim: null }, rand);
  }
}

function skylineNear(x: number) {
  for (let i = 0; i < NEAR_HILLS.length - 1; i++) {
    const [x0, y0] = NEAR_HILLS[i];
    const [x1, y1] = NEAR_HILLS[i + 1];
    if (x >= x0 && x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return LAKE_SHORE;
}

function star(ctx: Ctx, M: PlaneMapper, x: number, y: number, r: number, a: number, tint: string) {
  if (r > 0.004) glow(ctx, M.x(x), M.y(y), M.s(r * 3.2), tint, a * 0.35, 0.25);
  ellipse(ctx, M.x(x), M.y(y), Math.max(0.7, M.s(r)), Math.max(0.7, M.s(r)), `rgba(${tint},${a})`);
}

function lakesideFar(width: number, height: number) {
  const { canvas, ctx } = makeCanvas(width, height);
  const M = planeMapper(FAR_PLANE, width, height);
  const rand = seededRandom(61);
  const sy = M.y(LAKE_SHORE);

  // sky: deep navy into indigo, a faint glow low over the mountains
  const sky = ctx.createLinearGradient(0, 0, 0, sy);
  sky.addColorStop(0, "#040817");
  sky.addColorStop(0.4, "#0a1232");
  sky.addColorStop(0.7, "#18245a");
  sky.addColorStop(1, "#2c3d78");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, sy + 1);

  // a very faint Milky Way band, upper-left to upper-right
  ctx.save();
  ctx.translate(M.x(-0.8), M.y(2.75));
  ctx.rotate(-0.28);
  ctx.scale(1, 0.16);
  const band = ctx.createRadialGradient(0, 0, 0, 0, 0, M.s(1.7));
  band.addColorStop(0, "rgba(150,160,215,0.1)");
  band.addColorStop(1, "rgba(150,160,215,0)");
  ctx.fillStyle = band;
  ctx.fillRect(-M.s(1.7), -M.s(1.7), M.s(3.4), M.s(3.4));
  ctx.restore();

  // stars: three brightness classes, denser towards the top and along the band
  const tints = ["255,255,255", "220,230,255", "255,236,214"];
  for (let i = 0; i < 300; i++) {
    const x = M.left + rand() * FAR_PLANE.w;
    const y = 1.6 + (1 - rand() ** 1.6) * 1.5;
    if (y < skylineAt(x) + 0.03) continue;
    if (Math.hypot(x - MOON.x, y - MOON.y) < MOON.r * 2.2) continue;
    const m = rand();
    const r = m > 0.96 ? 0.0058 : m > 0.8 ? 0.0036 : 0.0022;
    const a = m > 0.96 ? 0.95 : m > 0.8 ? 0.7 : 0.35 + rand() * 0.3;
    star(ctx, M, x, y, r, a, tints[Math.floor(rand() * tints.length)]);
  }
  for (let i = 0; i < 140; i++) {
    const t = rand();
    const x = -2.2 + t * 2.9 + (rand() - 0.5) * 0.25;
    const y = 2.75 + (x + 0.8) * 0.28 + (rand() - 0.5) * 0.22;
    if (y < skylineAt(x) + 0.03 || Math.hypot(x - MOON.x, y - MOON.y) < MOON.r * 2.2) continue;
    star(ctx, M, x, y, 0.0018, 0.3 + rand() * 0.25, "225,230,255");
  }

  // crescent moon with a soft, restrained halo and faint earthshine
  glow(ctx, M.x(MOON.x), M.y(MOON.y), M.s(MOON.r * 3.2), "170,186,232", 0.2, 0.3);
  ellipse(ctx, M.x(MOON.x), M.y(MOON.y), M.s(MOON.r), M.s(MOON.r), "rgba(52,64,104,0.55)");
  {
    const d = Math.ceil(M.s(MOON.r * 2)) + 4;
    const { canvas: mc, ctx: m } = makeCanvas(d, d);
    const c = d / 2;
    const r = M.s(MOON.r);
    const g = m.createRadialGradient(c - r * 0.3, c + r * 0.2, 0, c, c, r);
    g.addColorStop(0, "#f7f8ff");
    g.addColorStop(1, "#cfd8f2");
    m.fillStyle = g;
    m.beginPath();
    m.arc(c, c, r, 0, Math.PI * 2);
    m.fill();
    m.globalCompositeOperation = "destination-out";
    m.beginPath();
    m.arc(c + r * 0.42, c - r * 0.28, r * 0.9, 0, Math.PI * 2);
    m.fill();
    ctx.drawImage(mc, M.x(MOON.x) - c, M.y(MOON.y) - c);
  }

  mountains(ctx, M, rand);

  // the lake: a darker mirror of the mountains, broken by faint ripples
  const lake = ctx.createLinearGradient(0, sy, 0, height);
  lake.addColorStop(0, "#131c40");
  lake.addColorStop(0.3, "#0c1332");
  lake.addColorStop(1, "#060a1c");
  ctx.fillStyle = lake;
  ctx.fillRect(0, sy, width, height - sy);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, sy, width, height - sy);
  ctx.clip();
  ctx.translate(0, 2 * sy);
  ctx.scale(1, -1);
  ctx.globalAlpha = 0.45;
  ridge(ctx, M, FAR_RIDGE, "#1e2850", null, LAKE_SHORE);
  ridge(ctx, M, MID_RIDGE, "#111a38", null, LAKE_SHORE);
  ridge(ctx, M, NEAR_HILLS, "#090e24", null, LAKE_SHORE - 0.01);
  ctx.restore();
  const deep = ctx.createLinearGradient(0, sy, 0, M.y(0.6));
  deep.addColorStop(0, "rgba(5,8,22,0)");
  deep.addColorStop(1, "rgba(5,8,22,0.55)");
  ctx.fillStyle = deep;
  ctx.fillRect(0, sy, width, M.y(0.6) - sy);
  for (let i = 0; i < 90; i++) {
    const y = LAKE_SHORE - 0.01 - rand() ** 1.4 * 1.2;
    const x = M.left + rand() * FAR_PLANE.w;
    const len = 0.05 + rand() * 0.3 * (1.6 - y);
    ctx.fillStyle = `rgba(140,160,220,${0.04 + rand() * 0.06})`;
    ctx.fillRect(M.x(x), M.y(y), M.s(len), Math.max(1, M.s(0.003)));
  }
  // the moon's broken reflection, widening towards the viewer
  const prev = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = "lighter";
  glow(ctx, M.x(MOON.x), M.y(LAKE_SHORE - 0.04), M.s(0.25), "160,176,225", 0.12, 0.3);
  for (let i = 0; i < 320; i++) {
    const t = rand() ** 0.9;
    const y = LAKE_SHORE - 0.012 - 0.8 * t;
    const x = MOON.x + ((rand() + rand() + rand() - 1.5) / 1.5) * (0.015 + 0.11 * t);
    const len = 0.008 + 0.045 * t * (0.5 + rand());
    const a = (0.7 - 0.4 * t) * (0.3 + rand() * 0.7) * Math.exp(-(((x - MOON.x) / (0.03 + 0.12 * t)) ** 2));
    ctx.fillStyle = `rgba(210,220,250,${a})`;
    ctx.fillRect(M.x(x - len / 2), M.y(y), M.s(len), Math.max(1, M.s(0.002 + 0.004 * t)));
  }
  ctx.globalCompositeOperation = prev;

  // a small cabin on the right shore with one warm window
  const cx = -0.02;
  const cb = LAKE_SHORE + 0.004;
  ctx.fillStyle = "#070b1d";
  ctx.fillRect(M.x(cx - 0.035), M.y(cb + 0.04), M.s(0.07), M.s(0.04));
  ctx.beginPath();
  ctx.moveTo(M.x(cx - 0.045), M.y(cb + 0.04));
  ctx.lineTo(M.x(cx), M.y(cb + 0.072));
  ctx.lineTo(M.x(cx + 0.045), M.y(cb + 0.04));
  ctx.closePath();
  ctx.fill();
  glow(ctx, M.x(cx + 0.012), M.y(cb + 0.02), M.s(0.05), "255,196,120", 0.35, 0.25);
  ctx.fillStyle = "#ffcf8a";
  ctx.fillRect(M.x(cx + 0.005), M.y(cb + 0.026), M.s(0.014), M.s(0.012));
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = `rgba(255,196,120,${0.28 - i * 0.04})`;
    ctx.fillRect(M.x(cx + 0.004 + (i % 2) * 0.003), M.y(LAKE_SHORE - 0.008 - i * 0.012), M.s(0.016), Math.max(1, M.s(0.004)));
  }
  ctx.globalCompositeOperation = prev;

  return toTexture(canvas);
}

/** Dark pines framing both edges, reeds and stones along the near shore. */
function lakesideNear(width: number, height: number) {
  const { canvas, ctx } = makeCanvas(width, height);
  const M = planeMapper(NEAR_PLANE, width, height);
  const rand = seededRandom(67);
  const style = { body: "#050916", snow: null, rim: "rgba(110,130,190,0.2)" };
  pine(ctx, M, -1.5, 0.6, 1.45, 0.6, style, rand);
  pine(ctx, M, -1.78, 0.58, 1.15, 0.5, style, rand);
  pine(ctx, M, 0.08, 0.7, 1.05, 0.4, style, rand);
  pine(ctx, M, 0.34, 0.66, 1.25, 0.48, style, rand);
  // shore: dark stones and reeds
  ctx.fillStyle = "#050815";
  ctx.beginPath();
  ctx.moveTo(M.x(M.left), M.y(0.86));
  for (let x = M.left; x <= M.right + 0.08; x += 0.08) ctx.lineTo(M.x(x), M.y(0.84 + rand() * 0.03));
  ctx.lineTo(M.x(M.right), M.y(M.bottom));
  ctx.lineTo(M.x(M.left), M.y(M.bottom));
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 9; i++) {
    ellipse(ctx, M.x(-1.7 + rand() * 2.1), M.y(0.86 + rand() * 0.02), M.s(0.03 + rand() * 0.04), M.s(0.015 + rand() * 0.01), "#070b1c");
  }
  ctx.strokeStyle = "#060a18";
  ctx.lineCap = "round";
  for (let i = 0; i < 34; i++) {
    const x = i < 20 ? -1.45 + rand() * 0.55 : -0.42 + rand() * 0.36;
    const h = 0.06 + rand() * 0.09;
    ctx.lineWidth = Math.max(1, M.s(0.005));
    ctx.beginPath();
    ctx.moveTo(M.x(x), M.y(0.86));
    ctx.quadraticCurveTo(M.x(x + 0.008), M.y(0.86 + h * 0.6), M.x(x + 0.025 * (rand() - 0.4)), M.y(0.86 + h));
    ctx.stroke();
  }
  return toTexture(canvas);
}

export function createLakesideTextures(farWidth: number, farHeight: number, nearSize: number) {
  return { far: lakesideFar(farWidth, farHeight), near: lakesideNear(nearSize, nearSize) };
}

// ── textures for the animated layers ────────────────────────────────────────

/** Soft round star sprite for the twinkling stars (white). */
export function createStarSprite() {
  const size = 32;
  const { canvas, ctx } = makeCanvas(size, size);
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 15);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.18, "rgba(255,255,255,0.85)");
  g.addColorStop(0.45, "rgba(255,255,255,0.18)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return toTexture(canvas);
}

/** Shooting-star streak: bright head on the right, tail fading to the left. */
export function createStreakSprite() {
  const { canvas, ctx } = makeCanvas(128, 8);
  const g = ctx.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.85, "rgba(220,230,255,0.6)");
  g.addColorStop(1, "rgba(255,255,255,1)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 2, 128, 4);
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fillRect(64, 1, 64, 6);
  return toTexture(canvas);
}

/** Repeating ripple lines for the moonlit water. */
export function createRippleLineTexture() {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = seededRandom(68);
  for (let i = 0; i < 70; i++) {
    const w = 4 + rand() * 20;
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = `rgba(255,255,255,${0.3 + rand() * 0.7})`;
    ctx.fillRect(x, y, w, 1);
    if (x + w > size) ctx.fillRect(x - size, y, w, 1);
  }
  const tex = toTexture(canvas);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  return tex;
}

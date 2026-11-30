import type { CanvasTexture } from "three";
import { seededRandom } from "@/lib/textures";
import type { WindowAtmosphereId } from "@/lib/windowAtmospheres";
import { FAR_PLANE, HORIZON_Y, NEAR_PLANE, planeMapper, type PlaneMapper } from "./exteriorLayout";
import { ellipse, glow, makeCanvas, pine, toTexture, type Ctx, type PineStyle } from "./paint";
import { createLakesideTextures } from "./scenes/lakeside";
import { createRainyStreetTextures } from "./scenes/rainyStreet";
import { createSeasideTextures } from "./scenes/seaside";

/**
 * Procedural exterior art, painted in world metres through `planeMapper` so every
 * subject lands inside the window crop (see exteriorLayout.ts). Stylized, low-detail
 * shapes in the room's navy / cream / warm-gold language — not photoreal.
 */

// ── Shared building blocks (world units in, pixels out) ──────────────────────

interface HouseSpec {
  x: number;
  baseY: number;
  w: number;
  wallH: number;
  roofH: number;
  /** "gable": triangular end faces us; "side": long roof slope faces us. */
  kind: "gable" | "side";
  /** Window slots: [x offset from centre (m), y above base (m), lit 0..1]. */
  windows: [number, number, number][];
  chimney?: number;
  door?: number;
}

interface HouseStyle {
  wall: string;
  wallShade: string;
  roof: string;
  roofLight: string | null;
  eave: string;
  frame: string;
  /** rgb of the lit window colour. */
  lit: string;
  litCore: string;
  glowAlpha: number;
  sillSnow: string | null;
}

function house(ctx: Ctx, M: PlaneMapper, h: HouseSpec, s: HouseStyle) {
  const l = h.x - h.w / 2;
  const r = h.x + h.w / 2;
  const top = h.baseY + h.wallH;
  const over = h.w * 0.06;

  // chimney behind the roof
  if (h.chimney !== undefined) {
    const cx = h.x + h.chimney;
    const cw = h.w * 0.09;
    ctx.fillStyle = s.wallShade;
    ctx.fillRect(M.x(cx - cw / 2), M.y(top + h.roofH * 1.05), M.s(cw), M.s(h.roofH * 0.7));
    if (s.roofLight) {
      ctx.fillStyle = s.roofLight;
      ctx.fillRect(M.x(cx - cw * 0.6), M.y(top + h.roofH * 1.05) - M.s(0.012), M.s(cw * 1.2), M.s(0.014));
    }
  }

  // walls with a little shading on the right (away from the street light)
  const wg = ctx.createLinearGradient(M.x(l), 0, M.x(r), 0);
  wg.addColorStop(0, s.wall);
  wg.addColorStop(1, s.wallShade);
  ctx.fillStyle = wg;
  ctx.fillRect(M.x(l), M.y(top), M.s(h.w), M.s(h.wallH) + 1);

  // roof
  ctx.fillStyle = s.roof;
  ctx.beginPath();
  if (h.kind === "gable") {
    ctx.moveTo(M.x(l - over), M.y(top));
    ctx.lineTo(M.x(h.x), M.y(top + h.roofH));
    ctx.lineTo(M.x(r + over), M.y(top));
  } else {
    ctx.moveTo(M.x(l - over), M.y(top));
    ctx.lineTo(M.x(l + h.w * 0.12), M.y(top + h.roofH));
    ctx.lineTo(M.x(r - h.w * 0.12), M.y(top + h.roofH));
    ctx.lineTo(M.x(r + over), M.y(top));
  }
  ctx.closePath();
  ctx.fill();
  if (s.roofLight) {
    // brighter snow along the ridge / upper slope
    ctx.fillStyle = s.roofLight;
    ctx.beginPath();
    if (h.kind === "gable") {
      ctx.moveTo(M.x(h.x), M.y(top + h.roofH));
      ctx.lineTo(M.x(l + h.w * 0.12), M.y(top + h.roofH * 0.28));
      ctx.lineTo(M.x(h.x), M.y(top + h.roofH * 0.62));
    } else {
      ctx.moveTo(M.x(l + h.w * 0.12), M.y(top + h.roofH));
      ctx.lineTo(M.x(r - h.w * 0.12), M.y(top + h.roofH));
      ctx.lineTo(M.x(r - h.w * 0.2), M.y(top + h.roofH * 0.6));
      ctx.lineTo(M.x(l + h.w * 0.08), M.y(top + h.roofH * 0.6));
    }
    ctx.closePath();
    ctx.fill();
  }
  // eave shadow line
  ctx.fillStyle = s.eave;
  ctx.fillRect(M.x(l), M.y(top), M.s(h.w), Math.max(1, M.s(0.012)));

  // windows
  const ww = Math.min(0.085, h.w * 0.17);
  const wh = ww * 1.18;
  for (const [ox, oy, lit] of h.windows) {
    const cx = h.x + ox;
    const cy = h.baseY + oy;
    const x0 = M.x(cx - ww / 2);
    const y0 = M.y(cy + wh / 2);
    if (lit > 0) {
      glow(ctx, M.x(cx), M.y(cy), M.s(ww * 2.4), s.lit, s.glowAlpha * lit);
      const g = ctx.createRadialGradient(M.x(cx), M.y(cy), 0, M.x(cx), M.y(cy), M.s(ww * 0.75));
      g.addColorStop(0, s.litCore);
      g.addColorStop(1, `rgba(${s.lit},${0.75 + 0.25 * lit})`);
      ctx.globalAlpha = 0.55 + 0.45 * lit;
      ctx.fillStyle = g;
      ctx.fillRect(x0, y0, M.s(ww), M.s(wh));
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = "rgba(8,12,22,0.85)";
      ctx.fillRect(x0, y0, M.s(ww), M.s(wh));
    }
    // muntins + frame
    ctx.fillStyle = s.frame;
    const bar = Math.max(1, M.s(0.006));
    ctx.fillRect(M.x(cx) - bar / 2, y0, bar, M.s(wh));
    ctx.fillRect(x0, M.y(cy) - bar / 2, M.s(ww), bar);
    if (s.sillSnow) {
      ctx.fillStyle = s.sillSnow;
      ctx.fillRect(x0 - M.s(0.006), M.y(cy - wh / 2), M.s(ww + 0.012), Math.max(1.5, M.s(0.01)));
    }
  }

  if (h.door !== undefined) {
    const dx = h.x + h.door;
    const dw = h.w * 0.15;
    const dh = h.wallH * 0.62;
    ctx.fillStyle = "rgba(10,14,24,0.95)";
    ctx.fillRect(M.x(dx - dw / 2), M.y(h.baseY + dh), M.s(dw), M.s(dh));
    // porch lamp
    glow(ctx, M.x(dx + dw * 0.85), M.y(h.baseY + dh * 1.05), M.s(0.07), s.lit, s.glowAlpha * 1.1, 0.25);
    ellipse(ctx, M.x(dx + dw * 0.85), M.y(h.baseY + dh * 1.05), M.s(0.007), M.s(0.009), s.litCore);
  }
}

/** Streetlight with a warm pool of light on the ground beneath it. */
function streetlight(ctx: Ctx, M: PlaneMapper, x: number, baseY: number, h: number, strength: number, pole: string) {
  const headX = x - h * 0.13;
  const headY = baseY + h;
  // light falling on the snow: a cone and an elliptical pool
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const cone = ctx.createLinearGradient(0, M.y(headY), 0, M.y(baseY));
  cone.addColorStop(0, `rgba(255,196,128,${0.1 * strength})`);
  cone.addColorStop(1, `rgba(255,196,128,${0.02 * strength})`);
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(M.x(headX - h * 0.03), M.y(headY - 0.01));
  ctx.lineTo(M.x(headX - h * 0.45), M.y(baseY - 0.02));
  ctx.lineTo(M.x(headX + h * 0.45), M.y(baseY - 0.02));
  ctx.lineTo(M.x(headX + h * 0.03), M.y(headY - 0.01));
  ctx.closePath();
  ctx.fill();
  const pool = ctx.createRadialGradient(M.x(headX), M.y(baseY - 0.01), 0, M.x(headX), M.y(baseY - 0.01), M.s(h * 0.55));
  pool.addColorStop(0, `rgba(255,190,120,${0.5 * strength})`);
  pool.addColorStop(0.5, `rgba(255,180,110,${0.17 * strength})`);
  pool.addColorStop(1, "rgba(255,180,110,0)");
  ctx.fillStyle = pool;
  ctx.setTransform(1, 0, 0, 0.3, 0, M.y(baseY - 0.01) * 0.7);
  ctx.beginPath();
  ctx.arc(M.x(headX), M.y(baseY - 0.01), M.s(h * 0.55), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // pole, arm and head
  ctx.strokeStyle = pole;
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(1.5, M.s(0.011));
  ctx.beginPath();
  ctx.moveTo(M.x(x), M.y(baseY));
  ctx.lineTo(M.x(x), M.y(headY + 0.012));
  ctx.quadraticCurveTo(M.x(x), M.y(headY + 0.03), M.x(headX + h * 0.02), M.y(headY + 0.02));
  ctx.stroke();
  ctx.fillStyle = pole;
  ctx.beginPath();
  ctx.moveTo(M.x(headX - 0.022), M.y(headY));
  ctx.lineTo(M.x(headX - 0.012), M.y(headY + 0.022));
  ctx.lineTo(M.x(headX + 0.012), M.y(headY + 0.022));
  ctx.lineTo(M.x(headX + 0.022), M.y(headY));
  ctx.closePath();
  ctx.fill();
  // bulb: a small halo attached to the head, not a floating sphere
  glow(ctx, M.x(headX), M.y(headY - 0.004), M.s(0.085), "255,205,140", 0.75 * strength, 0.22);
  ellipse(ctx, M.x(headX), M.y(headY - 0.002), M.s(0.014), M.s(0.006), "#ffe7bf");
}

// ── Snowy Night ─────────────────────────────────────────────────────────────

const SNOWY_HOUSE: HouseStyle = {
  wall: "#1d2739",
  wallShade: "#151d2c",
  roof: "#7c8da5",
  roofLight: "#a0afc3",
  eave: "#0f1622",
  frame: "rgba(40,30,22,0.9)",
  lit: "255,196,120",
  litCore: "#ffe2b0",
  glowAlpha: 0.42,
  sillSnow: "#93a4ba",
};

const SNOWY_FAR_HOUSE: HouseStyle = {
  ...SNOWY_HOUSE,
  wall: "#1f2a3f",
  wallShade: "#1a2437",
  roof: "#66778f",
  roofLight: "#7b8ca4",
  eave: "#161f30",
  glowAlpha: 0.3,
  sillSnow: null,
};

function snowyFar(width: number, height: number) {
  const { canvas, ctx } = makeCanvas(width, height);
  const M = planeMapper(FAR_PLANE, width, height);
  const rand = seededRandom(31);
  const hy = M.y(HORIZON_Y);

  // sky: cold navy, a few values lighter where the town lights the low clouds
  const sky = ctx.createLinearGradient(0, 0, 0, hy);
  sky.addColorStop(0, "#050b17");
  sky.addColorStop(0.45, "#0a1426");
  sky.addColorStop(0.82, "#132139");
  sky.addColorStop(1, "#1d2c45");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, hy + 2);

  // soft overcast: broad, faint cloud banks
  for (let i = 0; i < 9; i++) {
    const cx = M.x(-2.2 + rand() * 3.0);
    const cy = M.y(1.9 + rand() * 1.2);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, M.s(0.5 + rand() * 0.4));
    g.addColorStop(0, `rgba(120,140,175,${0.04 + rand() * 0.04})`);
    g.addColorStop(1, "rgba(120,140,175,0)");
    ctx.fillStyle = g;
    ctx.setTransform(1, 0, 0, 0.35, 0, cy * 0.65);
    ctx.fillRect(cx - M.s(1), cy - M.s(1), M.s(2), M.s(2));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  // hidden moon brightening the clouds, upper left
  glow(ctx, M.x(-1.45), M.y(2.85), M.s(0.85), "150,170,205", 0.1, 0.3);
  // warm-cool glow over the town
  const town = ctx.createLinearGradient(0, M.y(HORIZON_Y + 0.45), 0, hy);
  town.addColorStop(0, "rgba(190,175,165,0)");
  town.addColorStop(1, "rgba(190,170,155,0.08)");
  ctx.fillStyle = town;
  ctx.fillRect(0, M.y(HORIZON_Y + 0.45), width, hy - M.y(HORIZON_Y + 0.45));

  // snow ground: lighter than the sky — the key value contrast of a winter night
  const ground = ctx.createLinearGradient(0, hy, 0, height);
  ground.addColorStop(0, "#3f4f68");
  ground.addColorStop(0.18, "#38475f");
  ground.addColorStop(0.5, "#2d3a50");
  ground.addColorStop(1, "#1e2839");
  ctx.fillStyle = ground;
  ctx.fillRect(0, hy, width, height - hy);
  // gentle drifts
  for (let i = 0; i < 7; i++) {
    const y = HORIZON_Y - 0.1 - rand() * 1.2;
    ellipse(ctx, M.x(-2.2 + rand() * 3.0), M.y(y), M.s(0.4 + rand() * 0.5), M.s(0.03 + rand() * 0.03), "rgba(190,205,225,0.06)");
  }

  // distant wooded ridge with tiny snowy pines
  ctx.fillStyle = "#162238";
  ctx.beginPath();
  ctx.moveTo(0, hy + 2);
  for (let x = M.left; x <= M.right + 0.05; x += 0.05) {
    const ry = HORIZON_Y + 0.05 + 0.05 * Math.sin(x * 2.1 + 0.6) + 0.03 * Math.sin(x * 5.3) + rand() * 0.012;
    ctx.lineTo(M.x(x), M.y(ry));
  }
  ctx.lineTo(width, hy + 2);
  ctx.closePath();
  ctx.fill();
  for (let x = M.left; x <= M.right; x += 0.028 + rand() * 0.03) {
    const ry = HORIZON_Y + 0.04 + 0.05 * Math.sin(x * 2.1 + 0.6) + 0.03 * Math.sin(x * 5.3);
    pine(ctx, M, x, ry, 0.05 + rand() * 0.05, 0.035 + rand() * 0.02, { body: "#142035", snow: "#2f3e57", rim: null }, rand);
  }
  // haze in front of the ridge: distance
  const haze = ctx.createLinearGradient(0, M.y(HORIZON_Y + 0.2), 0, M.y(HORIZON_Y - 0.08));
  haze.addColorStop(0, "rgba(140,158,185,0)");
  haze.addColorStop(0.7, "rgba(130,150,180,0.12)");
  haze.addColorStop(1, "rgba(130,150,180,0.04)");
  ctx.fillStyle = haze;
  ctx.fillRect(0, M.y(HORIZON_Y + 0.2), width, M.s(0.28));

  // far row of small houses along the horizon
  const far: HouseSpec[] = [
    { x: -1.95, baseY: 1.4, w: 0.2, wallH: 0.1, roofH: 0.075, kind: "side", windows: [[0.03, 0.05, 0.8]] },
    { x: -1.6, baseY: 1.41, w: 0.18, wallH: 0.1, roofH: 0.085, kind: "gable", windows: [[0, 0.05, 1]] },
    { x: -0.98, baseY: 1.42, w: 0.22, wallH: 0.1, roofH: 0.07, kind: "side", windows: [[-0.05, 0.05, 0], [0.05, 0.05, 0.9]] },
    { x: -0.55, baseY: 1.43, w: 0.17, wallH: 0.09, roofH: 0.08, kind: "gable", windows: [[0, 0.045, 0.7]] },
    { x: -0.05, baseY: 1.41, w: 0.21, wallH: 0.1, roofH: 0.075, kind: "side", windows: [[-0.04, 0.05, 1], [0.05, 0.05, 0]] },
    { x: 0.42, baseY: 1.4, w: 0.2, wallH: 0.11, roofH: 0.08, kind: "gable", windows: [[0, 0.055, 0.8]] },
  ];
  for (const h of far) house(ctx, M, h, SNOWY_FAR_HOUSE);

  // mid-distance pines between the rows
  const midPine: PineStyle = { body: "#111b2e", snow: "#5f708b", rim: "rgba(140,160,190,0.4)" };
  for (const [x, by, h, w] of [
    [-1.78, 1.3, 0.3, 0.17],
    [-1.36, 1.33, 0.24, 0.14],
    [-0.76, 1.31, 0.27, 0.15],
    [0.2, 1.3, 0.33, 0.18],
    [0.62, 1.31, 0.26, 0.15],
  ] as const) {
    pine(ctx, M, x, by, h, w, midPine, rand);
  }

  // second haze layer: makes the far row and mid pines recede
  const haze2 = ctx.createLinearGradient(0, M.y(HORIZON_Y + 0.35), 0, M.y(1.2));
  haze2.addColorStop(0, "rgba(130,148,175,0)");
  haze2.addColorStop(1, "rgba(120,140,170,0.06)");
  ctx.fillStyle = haze2;
  ctx.fillRect(0, M.y(HORIZON_Y + 0.35), width, M.s(0.6));

  // a quiet lane, slightly bluer and trodden
  ctx.fillStyle = "#34435b";
  ctx.beginPath();
  ctx.moveTo(M.x(M.left), M.y(1.2));
  ctx.quadraticCurveTo(M.x(-0.8), M.y(1.24), M.x(M.right), M.y(1.29));
  ctx.lineTo(M.x(M.right), M.y(1.235));
  ctx.quadraticCurveTo(M.x(-0.8), M.y(1.185), M.x(M.left), M.y(1.15));
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(28,38,56,0.6)";
  ctx.lineWidth = Math.max(1, M.s(0.005));
  for (const off of [0.012, 0.035]) {
    ctx.beginPath();
    ctx.moveTo(M.x(M.left), M.y(1.16 + off));
    ctx.quadraticCurveTo(M.x(-0.8), M.y(1.2 + off), M.x(M.right), M.y(1.245 + off));
    ctx.stroke();
  }

  // streetlights along the lane (nearer ones a little brighter)
  const pole = "#121a28";
  streetlight(ctx, M, -1.52, 1.19, 0.3, 0.9, pole);
  streetlight(ctx, M, -0.97, 1.21, 0.31, 1, pole);
  streetlight(ctx, M, 0.08, 1.245, 0.28, 0.8, pole);

  // nearer row: two houses that carry the scene
  const near: HouseSpec[] = [
    {
      x: -1.18,
      baseY: 0.96,
      w: 0.5,
      wallH: 0.25,
      roofH: 0.21,
      kind: "gable",
      windows: [
        [-0.12, 0.14, 1],
        [0.12, 0.14, 0.75],
      ],
      chimney: -0.14,
    },
    {
      x: -0.36,
      baseY: 0.97,
      w: 0.46,
      wallH: 0.22,
      roofH: 0.15,
      kind: "side",
      windows: [
        [-0.13, 0.13, 0],
        [0.13, 0.13, 1],
      ],
      door: 0.0,
      chimney: -0.12,
    },
  ];
  for (const h of near) house(ctx, M, h, SNOWY_HOUSE);
  // chimney smoke drifting right, barely there
  for (let i = 0; i < 6; i++) {
    const sx = -1.32 + i * 0.035;
    const sy = 0.96 + 0.25 + 0.21 + 0.06 + i * 0.05;
    ellipse(ctx, M.x(sx), M.y(sy), M.s(0.03 + i * 0.012), M.s(0.02 + i * 0.008), `rgba(150,165,190,${0.07 - i * 0.009})`);
  }

  // soft snow banked against the house fronts
  for (const [x, y, w] of [
    [-1.18, 0.955, 0.3],
    [-0.36, 0.965, 0.28],
  ] as const) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 0.09, 0, M.y(y) * 0.91);
    const g = ctx.createRadialGradient(M.x(x), M.y(y), 0, M.x(x), M.y(y), M.s(w));
    g.addColorStop(0, "rgba(150,168,192,0.22)");
    g.addColorStop(1, "rgba(150,168,192,0)");
    ctx.fillStyle = g;
    ctx.fillRect(M.x(x - w), M.y(y) - M.s(w), M.s(w * 2), M.s(w * 2));
    ctx.restore();
  }
  for (let i = 0; i < 5; i++) {
    ellipse(ctx, M.x(-2 + rand() * 2.6), M.y(0.35 + rand() * 0.5), M.s(0.3 + rand() * 0.4), M.s(0.025 + rand() * 0.02), "rgba(190,205,225,0.05)");
  }
  // warm window light spilling onto the snow in front of the houses
  for (const [x, a] of [
    [-1.3, 0.16],
    [-1.06, 0.12],
    [-0.23, 0.16],
  ] as const) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 0.25, 0, M.y(0.9) * 0.75);
    glow(ctx, M.x(x), M.y(0.9), M.s(0.16), "255,190,120", a, 0.3);
    ctx.restore();
  }

  return toTexture(canvas);
}

/** Nearer garden: large pines framing each edge and low snow-capped shrubs. */
function snowyNear(width: number, height: number) {
  const { canvas, ctx } = makeCanvas(width, height);
  const M = planeMapper(NEAR_PLANE, width, height);
  const rand = seededRandom(37);
  const nearPine: PineStyle = { body: "#0b1320", snow: "#9aabc1", rim: "rgba(175,192,214,0.7)" };
  pine(ctx, M, -1.47, 0.62, 1.38, 0.62, nearPine, rand);
  pine(ctx, M, -1.78, 0.6, 1.1, 0.5, nearPine, rand);
  pine(ctx, M, 0.02, 0.74, 0.86, 0.36, nearPine, rand);
  pine(ctx, M, 0.3, 0.7, 1.1, 0.46, nearPine, rand);

  // low garden shrubs, rounded and capped with snow, just above the sill line
  for (let x = M.left - 0.05; x < M.right + 0.1; x += 0.13 + rand() * 0.08) {
    const rx = 0.09 + rand() * 0.07;
    const top = 0.84 + rand() * 0.08;
    const cy = top - rx * 0.55;
    ellipse(ctx, M.x(x), M.y(cy), M.s(rx), M.s(rx * 0.6), "#0c1421");
    // snow cap: the upper part of the mound, slightly flattened
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(M.x(x), M.y(cy), M.s(rx), M.s(rx * 0.6), 0, 0, Math.PI * 2);
    ctx.clip();
    ellipse(ctx, M.x(x - rx * 0.12), M.y(cy + rx * 0.5), M.s(rx * 1.02), M.s(rx * 0.42), "#8495ad");
    ellipse(ctx, M.x(x - rx * 0.2), M.y(cy + rx * 0.62), M.s(rx * 0.7), M.s(rx * 0.25), "#a3b2c6");
    ctx.restore();
  }
  // snow bank at the foot of the shrubs
  const drift = ctx.createLinearGradient(0, M.y(0.76), 0, M.y(0.5));
  drift.addColorStop(0, "rgba(70,84,106,0)");
  drift.addColorStop(0.3, "rgba(70,84,106,0.95)");
  drift.addColorStop(1, "rgba(52,64,84,1)");
  ctx.fillStyle = drift;
  ctx.beginPath();
  ctx.moveTo(M.x(M.left), M.y(0.74));
  for (let x = M.left; x <= M.right + 0.1; x += 0.1) ctx.lineTo(M.x(x), M.y(0.72 + rand() * 0.04));
  ctx.lineTo(M.x(M.right), M.y(M.bottom));
  ctx.lineTo(M.x(M.left), M.y(M.bottom));
  ctx.closePath();
  ctx.fill();

  return toTexture(canvas);
}

// ── Public API ──────────────────────────────────────────────────────────────

export interface AtmosphereTextureSet {
  far: CanvasTexture;
  near: CanvasTexture;
}

/** Far-plane pixel size: about 341 px/m on desktop, 256 px/m on low-power devices. */
export function farTextureSize(lowPower: boolean) {
  const width = lowPower ? 768 : 1024;
  return { width, height: Math.round((width * FAR_PLANE.h) / FAR_PLANE.w) };
}

const NEAR_SIZE = 512;

export function createAtmosphereTextures(id: WindowAtmosphereId, lowPower: boolean): AtmosphereTextureSet {
  const { width, height } = farTextureSize(lowPower);
  switch (id) {
    case "snowy":
      return { far: snowyFar(width, height), near: snowyNear(NEAR_SIZE, NEAR_SIZE) };
    case "rainy":
      return createRainyStreetTextures(width, height, NEAR_SIZE);
    case "sunset":
      return createSeasideTextures(width, height, NEAR_SIZE);
    case "starry":
      return createLakesideTextures(width, height, NEAR_SIZE);
  }
}

/** Soft, slightly irregular flake sprite (white; tinted per instance). */
export function createSnowSprite(soft: boolean) {
  const size = 64;
  const { canvas, ctx } = makeCanvas(size, size);
  const c = size / 2;
  const blob = (x: number, y: number, r: number, a: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    if (soft) {
      g.addColorStop(0, `rgba(255,255,255,${0.75 * a})`);
      g.addColorStop(0.4, `rgba(255,255,255,${0.42 * a})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
    } else {
      g.addColorStop(0, `rgba(255,255,255,${a})`);
      g.addColorStop(0.32, `rgba(255,255,255,${0.82 * a})`);
      g.addColorStop(0.62, `rgba(255,255,255,${0.28 * a})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };
  blob(c, c, c - 1, 1);
  // two faint lobes so it is not a perfect disc
  blob(c - 4, c - 2, c * 0.55, 0.22);
  blob(c + 3, c + 3, c * 0.5, 0.18);
  return toTexture(canvas);
}

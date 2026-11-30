import { NoColorSpace, RepeatWrapping } from "three";
import { seededRandom } from "@/lib/textures";
import { FAR_PLANE, NEAR_PLANE, planeMapper, type PlaneMapper } from "../exteriorLayout";
import { ellipse, glow, makeCanvas, toTexture, type Ctx } from "../paint";

/**
 * Golden Sunset: a calm sea under a low sun. The horizon sits below the window's
 * horizontal bar; the sun rests just above it in the lower-right pane, with its
 * glittering path running down the water towards the viewer.
 */

export const SEA_HORIZON = 1.55;
export const SUN = { x: -0.33, y: 1.67, r: 0.17 } as const;

/** Box (world metres on the far plane) of the animated sun-glitter layer. */
export const GLITTER_RECT = { cx: SUN.x, cy: 0.93, w: 1.1, h: 1.24 } as const;
/** Box of the animated wave-shimmer layer (the visible sea). */
export const WAVES_RECT = { cx: -0.75, cy: 0.62, w: 3.0, h: 1.86 } as const;
/** Box of the drifting cloud strata (upper sky). */
export const CLOUDS_RECT = { cx: -0.75, cy: 2.36, w: 3.0, h: 0.86 } as const;

const gauss = (rand: () => number) => (rand() + rand() + rand() - 1.5) / 1.5;

/** Faceted, softly lit cloud: a few-sided polygon with a sunlit underside. */
function cloud(ctx: Ctx, M: PlaneMapper, x: number, y: number, w: number, h: number, rand: () => number) {
  const n = 9;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const j = 0.8 + rand() * 0.35;
    pts.push([x + Math.cos(a) * w * j, y + Math.sin(a) * h * j * (Math.sin(a) > 0 ? 1 : 0.55)]);
  }
  const path = () => {
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(M.x(px), M.y(py)) : ctx.moveTo(M.x(px), M.y(py))));
    ctx.closePath();
  };
  path();
  ctx.fillStyle = "rgba(128,82,122,0.55)";
  ctx.fill();
  ctx.save();
  path();
  ctx.clip();
  const under = ctx.createLinearGradient(0, M.y(y + h * 0.2), 0, M.y(y - h));
  under.addColorStop(0, "rgba(247,178,138,0)");
  under.addColorStop(1, "rgba(250,186,140,0.85)");
  ctx.fillStyle = under;
  ctx.fillRect(M.x(x - w * 1.2), M.y(y + h), M.s(w * 2.4), M.s(h * 2.2));
  ctx.restore();
}

function seasideFar(width: number, height: number) {
  const { canvas, ctx } = makeCanvas(width, height);
  const M = planeMapper(FAR_PLANE, width, height);
  const rand = seededRandom(51);
  const hy = M.y(SEA_HORIZON);

  // sky: violet → dusty rose → coral → amber → pale gold at the horizon
  const sky = ctx.createLinearGradient(0, 0, 0, hy);
  sky.addColorStop(0, "#36305a");
  sky.addColorStop(0.3, "#6c4a72");
  sky.addColorStop(0.55, "#b9686e");
  sky.addColorStop(0.75, "#e8946a");
  sky.addColorStop(0.9, "#f5bd7c");
  sky.addColorStop(1, "#fbdca4");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, hy + 1);

  // the sun's wide glow, then the disc itself
  glow(ctx, M.x(SUN.x), M.y(SUN.y), M.s(1.25), "255,170,110", 0.4, 0.3);
  glow(ctx, M.x(SUN.x), M.y(SUN.y), M.s(0.5), "255,215,150", 0.55, 0.3);
  const disc = ctx.createRadialGradient(M.x(SUN.x), M.y(SUN.y), 0, M.x(SUN.x), M.y(SUN.y), M.s(SUN.r));
  disc.addColorStop(0, "#fff6dc");
  disc.addColorStop(0.75, "#ffe1a0");
  disc.addColorStop(0.93, "#ffcd84");
  disc.addColorStop(1, "rgba(255,200,130,0)");
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(M.x(SUN.x), M.y(SUN.y), M.s(SUN.r), 0, Math.PI * 2);
  ctx.fill();
  // two thin strata drawn across the sun
  for (const [y, a] of [
    [1.735, 0.35],
    [1.775, 0.25],
  ] as const) {
    const g = ctx.createLinearGradient(M.x(SUN.x - 0.5), 0, M.x(SUN.x + 0.45), 0);
    g.addColorStop(0, "rgba(150,82,104,0)");
    g.addColorStop(0.5, `rgba(150,82,104,${a})`);
    g.addColorStop(1, "rgba(150,82,104,0)");
    ctx.fillStyle = g;
    ctx.fillRect(M.x(SUN.x - 0.5), M.y(y), M.s(0.95), Math.max(2, M.s(0.012)));
  }

  // clouds: higher banks in the upper panes, lit from below
  for (const [x, y, w, h] of [
    [-1.55, 2.62, 0.34, 0.07],
    [-1.12, 2.45, 0.26, 0.05],
    [-0.2, 2.72, 0.4, 0.08],
    [0.25, 2.42, 0.26, 0.05],
    [-1.9, 2.25, 0.3, 0.05],
    [-0.55, 2.2, 0.2, 0.035],
  ] as const) {
    cloud(ctx, M, x, y, w, h, rand);
  }
  // birds, two tiny marks in the upper-left pane
  ctx.strokeStyle = "rgba(70,40,66,0.75)";
  ctx.lineWidth = Math.max(1, M.s(0.004));
  for (const [bx, by, s] of [
    [-1.36, 2.17, 0.02],
    [-1.29, 2.21, 0.015],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(M.x(bx - s), M.y(by + s * 0.35));
    ctx.quadraticCurveTo(M.x(bx - s * 0.4), M.y(by + s * 0.45), M.x(bx), M.y(by));
    ctx.quadraticCurveTo(M.x(bx + s * 0.4), M.y(by + s * 0.45), M.x(bx + s), M.y(by + s * 0.35));
    ctx.stroke();
  }

  // distant headland at the left, island at the right: hazy, faceted
  const land = (pts: [number, number][], fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(M.x(x), M.y(y)) : ctx.moveTo(M.x(x), M.y(y))));
    ctx.closePath();
    ctx.fill();
  };
  land(
    [
      [-2.3, SEA_HORIZON],
      [-2.3, 1.7],
      [-2.05, 1.76],
      [-1.86, 1.79],
      [-1.72, 1.74],
      [-1.55, 1.66],
      [-1.4, 1.6],
      [-1.28, SEA_HORIZON],
    ],
    "#9a6680",
  );
  land(
    [
      [-1.86, 1.79],
      [-1.72, 1.74],
      [-1.55, 1.66],
      [-1.68, 1.62],
    ],
    "#b07a8a",
  );
  land(
    [
      [-2.3, SEA_HORIZON],
      [-2.3, 1.63],
      [-2.1, 1.67],
      [-1.95, 1.65],
      [-1.78, 1.6],
      [-1.66, SEA_HORIZON],
    ],
    "#6d4560",
  );
  land(
    [
      [0.05, SEA_HORIZON],
      [0.14, 1.585],
      [0.26, 1.61],
      [0.38, 1.59],
      [0.5, SEA_HORIZON],
    ],
    "#a77286",
  );

  // the sea
  const sea = ctx.createLinearGradient(0, hy, 0, height);
  sea.addColorStop(0, "#e9b195");
  sea.addColorStop(0.08, "#c98a8c");
  sea.addColorStop(0.3, "#8a5c80");
  sea.addColorStop(0.6, "#4f3a68");
  sea.addColorStop(1, "#2c2550");
  ctx.fillStyle = sea;
  ctx.fillRect(0, hy, width, height - hy);
  // low-poly wave facets: rows that grow towards the viewer, lit faces catch the sky
  const rows = 34;
  for (let k = 0; k < rows; k++) {
    const yTop = SEA_HORIZON - 1.86 * (k / rows) ** 1.75;
    const yBot = SEA_HORIZON - 1.86 * ((k + 1) / rows) ** 1.75;
    const rh = yTop - yBot;
    const depth = (k + 0.5) / rows;
    const L = Math.max(0.015, rh * 7);
    let x = M.left - rand() * L;
    while (x < M.right) {
      const len = L * (0.7 + rand() * 0.6);
      const near = Math.exp(-(((x + len / 2 - SUN.x) / (0.1 + 0.45 * depth)) ** 2));
      const yMid = yTop - rh * (0.45 + rand() * 0.15);
      ctx.fillStyle = `rgba(255,${190 + Math.round(40 * near)},${150 + Math.round(30 * near)},${0.1 + 0.12 * (1 - depth) + 0.3 * near})`;
      ctx.beginPath();
      ctx.moveTo(M.x(x), M.y(yMid));
      ctx.lineTo(M.x(x + len * 0.45), M.y(yTop));
      ctx.lineTo(M.x(x + len), M.y(yMid));
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = `rgba(36,22,58,${0.14 + 0.16 * depth})`;
      ctx.beginPath();
      ctx.moveTo(M.x(x), M.y(yMid));
      ctx.lineTo(M.x(x + len), M.y(yMid));
      ctx.lineTo(M.x(x + len * 0.55), M.y(yBot));
      ctx.closePath();
      ctx.fill();
      x += len * (0.8 + rand() * 0.4);
    }
  }
  // bright line right at the horizon below the sun
  const hl = ctx.createLinearGradient(M.x(SUN.x - 0.7), 0, M.x(SUN.x + 0.7), 0);
  hl.addColorStop(0, "rgba(255,226,170,0)");
  hl.addColorStop(0.5, "rgba(255,236,190,0.8)");
  hl.addColorStop(1, "rgba(255,226,170,0)");
  ctx.fillStyle = hl;
  ctx.fillRect(M.x(SUN.x - 0.7), hy, M.s(1.4), Math.max(2, M.s(0.008)));
  // the sun's glittering path, widening towards the viewer
  const prev = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 1100; i++) {
    const t = rand() ** 0.85;
    const y = SEA_HORIZON - 0.005 - 1.75 * t ** 1.5;
    const x = SUN.x + gauss(rand) * (0.03 + 0.4 * t);
    const len = 0.008 + 0.05 * t * (0.5 + rand());
    const a = (0.75 - 0.45 * t) * (0.3 + rand() * 0.7) * Math.exp(-(((x - SUN.x) / (0.05 + 0.4 * t)) ** 2));
    ctx.fillStyle = `rgba(255,214,150,${a})`;
    ctx.fillRect(M.x(x - len / 2), M.y(y), M.s(len), Math.max(1, M.s(0.002 + 0.006 * t)));
  }
  ctx.globalCompositeOperation = prev;
  // headland reflection: a darker, broken band below it
  ctx.fillStyle = "rgba(70,40,72,0.25)";
  for (let i = 0; i < 14; i++) {
    const y = SEA_HORIZON - 0.008 - i * 0.012;
    ctx.fillRect(M.x(-2.3), M.y(y), M.s(0.95 - i * 0.03 + rand() * 0.05), Math.max(1, M.s(0.005)));
  }

  // a small sailboat near the horizon (lower-left pane) and its reflection
  const bx = -1.1;
  const by = SEA_HORIZON - 0.012;
  ctx.fillStyle = "#4a2a44";
  ctx.beginPath();
  ctx.moveTo(M.x(bx - 0.04), M.y(by + 0.012));
  ctx.lineTo(M.x(bx + 0.045), M.y(by + 0.012));
  ctx.lineTo(M.x(bx + 0.03), M.y(by));
  ctx.lineTo(M.x(bx - 0.03), M.y(by));
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(M.x(bx), M.y(by + 0.016));
  ctx.lineTo(M.x(bx), M.y(by + 0.11));
  ctx.lineTo(M.x(bx + 0.042), M.y(by + 0.018));
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(M.x(bx - 0.006), M.y(by + 0.018));
  ctx.lineTo(M.x(bx - 0.006), M.y(by + 0.085));
  ctx.lineTo(M.x(bx - 0.034), M.y(by + 0.018));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(74,42,68,0.35)";
  for (let i = 0; i < 4; i++) ctx.fillRect(M.x(bx - 0.03 + (i % 2) * 0.006), M.y(by - 0.006 - i * 0.012), M.s(0.06), Math.max(1, M.s(0.004)));

  return toTexture(canvas);
}

/** Low dark rocks and dune grass in the bottom corners, rim-lit by the sun. */
function seasideNear(width: number, height: number) {
  const { canvas, ctx } = makeCanvas(width, height);
  const M = planeMapper(NEAR_PLANE, width, height);
  const rand = seededRandom(57);
  const rock = (pts: [number, number][], lit: [number, number][]) => {
    ctx.fillStyle = "#24151f";
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(M.x(x), M.y(y)) : ctx.moveTo(M.x(x), M.y(y))));
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#6a3c45";
    ctx.beginPath();
    lit.forEach(([x, y], i) => (i ? ctx.lineTo(M.x(x), M.y(y)) : ctx.moveTo(M.x(x), M.y(y))));
    ctx.closePath();
    ctx.fill();
  };
  rock(
    [
      [-1.95, 0.35],
      [-1.95, 0.98],
      [-1.72, 1.04],
      [-1.5, 0.99],
      [-1.32, 0.93],
      [-1.2, 0.86],
      [-1.15, 0.35],
    ],
    [
      [-1.72, 1.04],
      [-1.5, 0.99],
      [-1.32, 0.93],
      [-1.42, 0.95],
      [-1.6, 0.99],
    ],
  );
  rock(
    [
      [-0.12, 0.35],
      [-0.1, 0.88],
      [0.05, 0.96],
      [0.22, 1.0],
      [0.5, 0.95],
      [0.5, 0.35],
    ],
    [
      [-0.1, 0.88],
      [0.05, 0.96],
      [0.0, 0.93],
    ],
  );
  // dune grass
  ctx.strokeStyle = "#2c1a24";
  ctx.lineCap = "round";
  for (let i = 0; i < 26; i++) {
    const x = i < 14 ? -1.9 + rand() * 0.65 : -0.15 + rand() * 0.6;
    const base = i < 14 ? 0.95 : 0.92;
    const h = 0.06 + rand() * 0.1;
    ctx.lineWidth = Math.max(1, M.s(0.006));
    ctx.beginPath();
    ctx.moveTo(M.x(x), M.y(base));
    ctx.quadraticCurveTo(M.x(x + 0.01), M.y(base + h * 0.6), M.x(x + 0.03 * (rand() - 0.3)), M.y(base + h));
    ctx.stroke();
  }
  ellipse(ctx, M.x(-1.6), M.y(0.6), M.s(0.5), M.s(0.35), "#24151f");
  return toTexture(canvas);
}

export function createSeasideTextures(farWidth: number, farHeight: number, nearSize: number) {
  return { far: seasideFar(farWidth, farHeight), near: seasideNear(nearSize, nearSize) };
}

// ── textures for the animated layers ────────────────────────────────────────

/** Repeating short horizontal glints (white; tinted by the material). */
export function createGlintTexture() {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = seededRandom(58);
  for (let i = 0; i < 260; i++) {
    const w = 3 + rand() * 14;
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = `rgba(255,255,255,${0.35 + rand() * 0.65})`;
    ctx.fillRect(x, y, w, 1 + Math.round(rand()));
    if (x + w > size) ctx.fillRect(x - size, y, w, 1);
  }
  const tex = toTexture(canvas);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  return tex;
}

/** Repeating faint wave lines across the sea. */
export function createWaveLineTexture() {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = seededRandom(59);
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  for (let i = 0; i < 70; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 10 + rand() * 40;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + w / 2, y - 2, x + w, y);
    ctx.stroke();
  }
  const tex = toTexture(canvas);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  return tex;
}

/**
 * Alpha mask (greyscale) for a glitter column: bright along the centre line,
 * widening downwards, fading in just below the horizon.
 */
export function createColumnMask(spreadTop: number, spreadBottom: number) {
  const w = 128;
  const h = 128;
  const { canvas, ctx } = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const t = y / (h - 1);
    const spread = spreadTop + (spreadBottom - spreadTop) * t;
    const fade = Math.min(1, t * 12) * (1 - t * 0.45);
    for (let x = 0; x < w; x++) {
      const d = (x / (w - 1) - 0.5) / spread;
      const v = Math.round(255 * Math.exp(-d * d) * fade);
      const i = (y * w + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return maskTexture(canvas);
}

/** Alpha mask for the wave layer: fades out at the horizon and near the bottom. */
export function createWaveMask() {
  const { canvas, ctx } = makeCanvas(4, 128);
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, "#000");
  g.addColorStop(0.08, "#666");
  g.addColorStop(0.5, "#fff");
  g.addColorStop(1, "#888");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 128);
  return maskTexture(canvas);
}

/** Wispy, horizontally tileable cloud strata with warm undersides (alpha). */
export function createCloudStrataTexture() {
  const w = 512;
  const h = 128;
  const { canvas, ctx } = makeCanvas(w, h);
  const rand = seededRandom(60);
  for (let i = 0; i < 26; i++) {
    const x = rand() * w;
    const y = 18 + rand() * (h - 36);
    const rx = 40 + rand() * 90;
    const ry = 2.5 + rand() * 4;
    const col = rand() > 0.4 ? "246,176,140" : "150,98,140";
    const alpha = 0.32 + rand() * 0.2;
    for (const ox of [-w, 0, w]) {
      const g = ctx.createRadialGradient(x + ox, y, 0, x + ox, y, rx);
      g.addColorStop(0, `rgba(${col},${alpha})`);
      g.addColorStop(1, `rgba(${col},0)`);
      ctx.save();
      ctx.setTransform(1, 0, 0, ry / rx, 0, y - (y * ry) / rx);
      ctx.fillStyle = g;
      ctx.fillRect(x + ox - rx, y - rx, rx * 2, rx * 2);
      ctx.restore();
    }
  }
  const tex = toTexture(canvas);
  tex.wrapS = RepeatWrapping;
  return tex;
}

/** Greyscale masks are data, not colour: no sRGB decoding. */
function maskTexture(canvas: HTMLCanvasElement) {
  const tex = toTexture(canvas);
  tex.colorSpace = NoColorSpace;
  return tex;
}

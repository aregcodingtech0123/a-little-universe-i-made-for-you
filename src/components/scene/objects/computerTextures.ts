import { CanvasTexture, LinearFilter, NearestFilter, SRGBColorSpace } from "three";
import { HEART_SPRITE, PIXEL_PALETTE } from "@/lib/computer/pixelCorverde";
import { seededRandom } from "@/lib/textures";

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return { canvas, ctx };
}

/**
 * What the monitor shows while nobody is using it: a dim phosphor glow, a few pixel stars and one
 * small green heart. Pixels, no words: all the text lives in the DOM window that opens over it.
 */
export function createIdleScreenTexture() {
  const W = 64;
  const H = 48;
  const { canvas, ctx } = makeCanvas(W, H);
  const bg = ctx.createRadialGradient(W / 2, H / 2, 4, W / 2, H / 2, W * 0.62);
  bg.addColorStop(0, "#14442f");
  bg.addColorStop(1, "#071a12");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const rand = seededRandom(11);
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = rand() > 0.5 ? "#9fe0a8" : "#4c8f69";
    ctx.fillRect(Math.floor(rand() * W), Math.floor(rand() * H), 1, 1);
  }

  const ox = Math.floor((W - 7) / 2);
  const oy = Math.floor((H - 6) / 2) - 1;
  HEART_SPRITE.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === ".") continue;
      ctx.fillStyle = PIXEL_PALETTE[row[x]];
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  });
  ctx.fillStyle = "#d6ffd9";
  ctx.fillRect(ox + 1, oy + 1, 1, 1);

  // faint scanlines
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  for (let y = 1; y < H; y += 2) ctx.fillRect(0, y, W, 1);

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.magFilter = NearestFilter;
  tex.minFilter = LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

/** A soft round glow (additive planes: the screen's light on the wall and the table, with no real light). */
export function createGlowTexture(rgb: readonly [number, number, number] = [120, 230, 160]) {
  const { canvas, ctx } = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  const [r, gg, b] = rgb;
  g.addColorStop(0, `rgba(${r},${gg},${b},0.9)`);
  g.addColorStop(0.45, `rgba(${r},${gg},${b},0.3)`);
  g.addColorStop(1, `rgba(${r},${gg},${b},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** The keyboard's keys: rows of small rounded caps on a cream plate. No lettering. */
export function createKeyboardTexture() {
  const W = 256;
  const H = 96;
  const { canvas, ctx } = makeCanvas(W, H);
  ctx.fillStyle = "#cdbf9d";
  ctx.fillRect(0, 0, W, H);
  const rand = seededRandom(5);
  const rows = [14, 13, 13, 11];
  const keyH = 17;
  const gap = 4;
  rows.forEach((count, r) => {
    const keyW = (W - 14 - gap * (count - 1)) / count;
    for (let i = 0; i < count; i++) {
      const x = 7 + i * (keyW + gap);
      const y = 7 + r * (keyH + gap);
      const tone = rand() > 0.88 ? "#8b7a58" : "#efe3cb";
      ctx.fillStyle = "#a89870";
      ctx.fillRect(x, y + 2, keyW, keyH);
      ctx.fillStyle = tone;
      ctx.fillRect(x, y, keyW, keyH - 1);
    }
  });
  // a long space bar on the last row
  ctx.fillStyle = "#a89870";
  ctx.fillRect(W * 0.28, 7 + 3 * (keyH + gap) + 2, W * 0.44, keyH);
  ctx.fillStyle = "#efe3cb";
  ctx.fillRect(W * 0.28, 7 + 3 * (keyH + gap), W * 0.44, keyH - 1);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

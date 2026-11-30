import { CanvasTexture, SRGBColorSpace } from "three";
import type { PlaneMapper } from "./exteriorLayout";

/** Generic canvas painting helpers shared by the exterior scene painters. */

export type Ctx = CanvasRenderingContext2D;

export function makeCanvas(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return { canvas, ctx };
}

export function toTexture(canvas: HTMLCanvasElement) {
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Soft radial glow, added on top of what is there (for lights). */
export function glow(ctx: Ctx, x: number, y: number, r: number, rgb: string, alpha: number, falloff = 0.35) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(falloff, `rgba(${rgb},${alpha * 0.35})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  const prev = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalCompositeOperation = prev;
}

export function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export interface PineStyle {
  body: string;
  snow: string | null;
  /** Light rim on the branch tips (snow, or wet/warm light); null for none. */
  rim: string | null;
}

/** Layered conifer standing at (x, baseY), `h` tall and `w` wide at the bottom. */
export function pine(ctx: Ctx, M: PlaneMapper, x: number, baseY: number, h: number, w: number, style: PineStyle, rand: () => number) {
  const tiers = h > 0.3 ? 5 : 4;
  const trunkH = h * 0.08;
  ctx.fillStyle = style.body;
  ctx.fillRect(M.x(x - w * 0.05), M.y(baseY + trunkH), M.s(w * 0.1), M.s(trunkH) + 1);
  for (let t = 0; t < tiers; t++) {
    // tiers overlap: each spans ~40 % of the crown and narrows towards the top
    const f0 = t / tiers;
    const bottom = baseY + trunkH + (h - trunkH) * f0 * 0.82;
    const top = Math.min(baseY + h, bottom + (h - trunkH) * 0.4);
    const half = (w / 2) * (1 - f0 * 0.78) * (0.92 + rand() * 0.16);
    const droop = (top - bottom) * 0.12;
    ctx.fillStyle = style.body;
    ctx.beginPath();
    ctx.moveTo(M.x(x), M.y(top));
    ctx.lineTo(M.x(x - half), M.y(bottom));
    ctx.quadraticCurveTo(M.x(x - half * 0.5), M.y(bottom + droop), M.x(x), M.y(bottom + droop * 0.4));
    ctx.quadraticCurveTo(M.x(x + half * 0.5), M.y(bottom + droop), M.x(x + half), M.y(bottom));
    ctx.closePath();
    ctx.fill();
    if (style.snow) {
      // snow lies on the upper slope of each tier, heavier on the left (wind side)
      const sb = top - (top - bottom) * 0.55;
      ctx.fillStyle = style.snow;
      ctx.beginPath();
      ctx.moveTo(M.x(x), M.y(top));
      ctx.lineTo(M.x(x - half * 0.62), M.y(sb));
      ctx.quadraticCurveTo(M.x(x - half * 0.2), M.y(sb + (top - bottom) * 0.12), M.x(x + half * 0.05), M.y(sb + (top - bottom) * 0.18));
      ctx.quadraticCurveTo(M.x(x + half * 0.3), M.y(sb + (top - bottom) * 0.2), M.x(x + half * 0.45), M.y(sb + (top - bottom) * 0.05));
      ctx.closePath();
      ctx.fill();
    }
    if (style.rim) {
      ctx.strokeStyle = style.rim;
      ctx.lineWidth = Math.max(1, M.s(0.006));
      ctx.beginPath();
      ctx.moveTo(M.x(x - half), M.y(bottom));
      ctx.quadraticCurveTo(M.x(x - half * 0.5), M.y(bottom + droop), M.x(x), M.y(bottom + droop * 0.4));
      ctx.stroke();
    }
  }
}

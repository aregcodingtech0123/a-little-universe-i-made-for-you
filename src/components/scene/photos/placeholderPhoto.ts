import { CanvasTexture, SRGBColorSpace } from "three";
import { palette } from "@/lib/palette";
import type { PlaceholderMotif } from "@/lib/photoWall";
import { seededRandom } from "@/lib/textures";

const SIZE = 256;

type Ctx = CanvasRenderingContext2D;

function gradient(ctx: Ctx, stops: [number, string][], y0 = 0, y1 = SIZE) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [at, color] of stops) g.addColorStop(at, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE, SIZE);
}

function disc(ctx: Ctx, x: number, y: number, r: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** A band of rolling land: `base` is its mean height, `amp` how far it rolls. */
function ridge(ctx: Ctx, base: number, amp: number, phase: number, fill: string, waves = 1.4) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, SIZE);
  for (let x = 0; x <= SIZE; x += 8) ctx.lineTo(x, base + Math.sin((x / SIZE) * Math.PI * waves + phase) * amp);
  ctx.lineTo(SIZE, SIZE);
  ctx.closePath();
  ctx.fill();
}

function star(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const len = i % 2 === 0 ? r : r * 0.35;
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
  }
  ctx.closePath();
  ctx.fill();
}

const PAINTERS: Record<PlaceholderMotif, (ctx: Ctx, rand: () => number) => void> = {
  hills(ctx) {
    gradient(ctx, [[0, "#d8e2d0"], [0.55, palette.cream]]);
    disc(ctx, 176, 82, 26, "#fff4dc");
    ridge(ctx, 150, 14, 0.4, palette.sage);
    ridge(ctx, 182, 16, 1.8, palette.sageDeep);
    ridge(ctx, 216, 12, 3.1, palette.emerald);
  },
  sky(ctx, rand) {
    gradient(ctx, [[0, palette.navy], [0.5, "#8a6f86"], [0.85, "#e9b98a"], [1, palette.cream]]);
    disc(ctx, 128, 176, 34, "rgba(255,238,204,0.9)");
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(30 + rand() * 200, 60 + rand() * 90, 36 + rand() * 24, 7 + rand() * 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  flowers(ctx, rand) {
    gradient(ctx, [[0, "#e3ead9"], [1, "#c9d6bd"]]);
    const colours = [palette.rose, palette.cream, palette.mustard, "#e6b7aa"];
    for (let i = 0; i < 7; i++) {
      const x = 34 + i * 31 + rand() * 8;
      const y = 120 + rand() * 50;
      ctx.strokeStyle = palette.sageDeep;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, SIZE);
      ctx.quadraticCurveTo(x + (rand() - 0.5) * 20, (y + SIZE) / 2, x, y);
      ctx.stroke();
      ctx.fillStyle = colours[i % colours.length];
      for (let p = 0; p < 6; p++) {
        const a = (p * Math.PI) / 3;
        disc(ctx, x + Math.cos(a) * 11, y + Math.sin(a) * 11, 9, colours[i % colours.length]);
      }
      disc(ctx, x, y, 7, palette.mustard);
    }
  },
  city(ctx, rand) {
    gradient(ctx, [[0, palette.navyInk], [0.6, palette.navy], [1, "#b9786f"]]);
    for (let x = -6, i = 0; x < SIZE; i++) {
      const w = 26 + rand() * 24;
      const h = 70 + rand() * 90;
      ctx.fillStyle = i % 2 ? palette.navyDeep : palette.night;
      ctx.fillRect(x, SIZE - h, w, h);
      ctx.fillStyle = palette.lampGlow;
      for (let wy = SIZE - h + 10; wy < SIZE - 8; wy += 16) {
        for (let wx = x + 6; wx < x + w - 8; wx += 12) if (rand() > 0.45) ctx.fillRect(wx, wy, 5, 7);
      }
      x += w + 2;
    }
  },
  sea(ctx) {
    gradient(ctx, [[0, "#d9e4ea"], [0.5, palette.cream]], 0, 140);
    ctx.fillStyle = palette.navy;
    ctx.fillRect(0, 140, SIZE, 116);
    gradient(ctx, [[0, "rgba(38,54,90,0)"], [1, "rgba(16,24,41,0.5)"]], 140, SIZE);
    disc(ctx, 150, 120, 20, "#fff1d2");
    ctx.strokeStyle = "rgba(239,227,203,0.45)";
    ctx.lineWidth = 2;
    for (let y = 156; y < SIZE; y += 18) {
      ctx.beginPath();
      for (let x = 0; x <= SIZE; x += 8) ctx.lineTo(x, y + Math.sin(x / 14 + y) * 3);
      ctx.stroke();
    }
  },
  window(ctx) {
    gradient(ctx, [[0, "#e9dcc0"], [1, "#d8c6a2"]]);
    ctx.fillStyle = palette.walnut;
    ctx.fillRect(58, 40, 140, 170);
    ctx.save();
    ctx.beginPath();
    ctx.rect(66, 48, 124, 154);
    ctx.clip();
    gradient(ctx, [[0, "#0d1426"], [1, "#2a3858"]], 48, 202);
    disc(ctx, 150, 90, 14, "#dfe8f6");
    ctx.restore();
    ctx.fillStyle = palette.walnut;
    ctx.fillRect(124, 48, 6, 154);
    ctx.fillRect(66, 120, 124, 6);
    ctx.fillStyle = "rgba(154,174,140,0.85)";
    ctx.fillRect(40, 30, 36, 190);
    ctx.fillRect(180, 30, 36, 190);
  },
  stars(ctx, rand) {
    gradient(ctx, [[0, palette.night], [1, palette.navy]]);
    ctx.fillStyle = "#f3e6c2";
    for (let i = 0; i < 46; i++) star(ctx, rand() * SIZE, rand() * SIZE, 1.5 + rand() * 3.5);
    ctx.beginPath();
    ctx.arc(176, 82, 26, 0, Math.PI * 2);
    ctx.arc(188, 74, 23, 0, Math.PI * 2, true);
    ctx.fillStyle = "#f6e9c4";
    ctx.fill("evenodd");
  },
  tree(ctx) {
    gradient(ctx, [[0, "#dfe9ea"], [1, palette.cream]]);
    ridge(ctx, 200, 8, 0.5, palette.sage, 1);
    ctx.fillStyle = palette.walnut;
    ctx.fillRect(120, 120, 14, 100);
    disc(ctx, 127, 100, 54, palette.sageDeep);
    disc(ctx, 98, 118, 34, palette.emerald);
    disc(ctx, 158, 116, 36, palette.sage);
    disc(ctx, 128, 70, 30, palette.emerald);
  },
  cup(ctx) {
    gradient(ctx, [[0, palette.creamWarm], [0.62, "#d8c29b"], [0.62, palette.oak], [1, palette.walnut]]);
    ctx.fillStyle = palette.paper;
    ctx.beginPath();
    ctx.ellipse(128, 176, 70, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palette.cream;
    ctx.beginPath();
    ctx.moveTo(82, 118);
    ctx.lineTo(174, 118);
    ctx.quadraticCurveTo(170, 172, 128, 172);
    ctx.quadraticCurveTo(86, 172, 82, 118);
    ctx.fill();
    ctx.strokeStyle = palette.cream;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(178, 140, 16, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.fillStyle = "#3a2416";
    ctx.beginPath();
    ctx.ellipse(128, 120, 44, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 3;
    for (const x of [112, 130, 148]) {
      ctx.beginPath();
      ctx.moveTo(x, 104);
      ctx.bezierCurveTo(x - 10, 88, x + 10, 76, x, 58);
      ctx.stroke();
    }
  },
};

/**
 * A neutral painted stand-in for a photograph (until it has an `image`): one of nine small,
 * different scenes in the room's palette, with its number in the corner so each photograph is
 * easy to tell apart. It is replaced, not mixed with, the real picture.
 */
export function createPlaceholderPhoto(motif: PlaceholderMotif, number: number) {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  PAINTERS[motif](ctx, seededRandom(number * 97 + 11));

  disc(ctx, 28, 28, 17, "rgba(16,24,41,0.55)");
  ctx.fillStyle = palette.cream;
  ctx.font = "italic 600 22px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(number), 28, 29);

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

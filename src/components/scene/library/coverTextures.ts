import { CanvasTexture, SRGBColorSpace } from "three";
import type { Book } from "@/lib/library";
import { BOOK_WIDTH, type BookTheme } from "@/lib/library/themes";
import { seededRandom } from "@/lib/textures";

/** Canvas pixels per metre on the spine; small, since a spine is only ever seen from afar. */
const SPINE_PX_PER_M = 1600;
const COVER_PX = 448;

type Ctx = CanvasRenderingContext2D;

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return { canvas, ctx };
}

function toTexture(canvas: HTMLCanvasElement) {
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** The serif already loaded for the page (Cormorant Garamond), with safe fallbacks. */
export function serifFamily() {
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-serif").trim();
  return `${family ? `${family}, ` : ""}Georgia, serif`;
}

// ---------- small drawing helpers ----------

function star4(ctx: Ctx, cx: number, cy: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const len = i % 2 === 0 ? r : r * 0.34;
    ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
  }
  ctx.closePath();
  ctx.fill();
}

function frame(ctx: Ctx, w: number, h: number, inset: number, color: string, lineWidth: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
}

function flower(ctx: Ctx, x: number, y: number, r: number, petal: string, centre: string, turn: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.fillStyle = petal;
  for (let i = 0; i < 5; i++) {
    ctx.rotate((Math.PI * 2) / 5);
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.62, r * 0.36, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = centre;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function wrap(ctx: Ctx, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Centre `text` on (cx, cy), shrinking it until it fits `maxWidth` in at most `maxLines` lines. */
function title(ctx: Ctx, text: string, family: string, cx: number, cy: number, maxWidth: number, size: number, maxLines = 3) {
  let px = size;
  let lines: string[] = [];
  for (; px > 14; px -= 2) {
    ctx.font = `italic 500 ${px}px ${family}`;
    lines = wrap(ctx, text, maxWidth);
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxWidth)) break;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lead = px * 1.12;
  lines.forEach((l, i) => ctx.fillText(l, cx, cy + (i - (lines.length - 1) / 2) * lead));
  return { lines: lines.length, lead, px };
}

/** Cloth: a soft vignette, a darker hinge groove along the spine and fine speckle. */
function cloth(ctx: Ctx, w: number, h: number, theme: BookTheme, seed: number) {
  ctx.fillStyle = theme.cover;
  ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(w * 0.55, h * 0.35, 10, w * 0.5, h * 0.5, h * 0.75);
  glow.addColorStop(0, "rgba(255,255,255,0.09)");
  glow.addColorStop(1, "rgba(0,0,0,0.2)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  const rand = seededRandom(seed);
  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.07)";
    ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1);
  }
}

// ---------- the cover ----------

function drawCover(ctx: Ctx, w: number, h: number, book: Book, theme: BookTheme, family: string) {
  cloth(ctx, w, h, theme, book.title.length * 31);
  const foil = theme.foil;
  ctx.fillStyle = foil;
  ctx.strokeStyle = foil;

  switch (theme.decoration) {
    case "corners": {
      frame(ctx, w, h, 28, foil, 3);
      frame(ctx, w, h, 38, foil, 1.2);
      for (const [x, y] of [
        [28, 28],
        [w - 28, 28],
        [28, h - 28],
        [w - 28, h - 28],
      ]) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-7, -7, 14, 14);
        ctx.restore();
      }
      title(ctx, book.title, family, w / 2, h * 0.4, w * 0.66, 64);
      ctx.fillRect(w * 0.36, h * 0.62, w * 0.28, 1.5);
      star4(ctx, w / 2, h * 0.62, 9);
      ctx.globalAlpha = 0.85;
      title(ctx, book.subtitle, family, w / 2, h * 0.72, w * 0.6, 24, 3);
      ctx.globalAlpha = 1;
      break;
    }
    case "flowers": {
      frame(ctx, w, h, 26, foil, 2);
      // a cream label, like a keepsake album
      ctx.fillStyle = "#f3ead2";
      ctx.beginPath();
      ctx.roundRect(w * 0.13, h * 0.2, w * 0.74, h * 0.34, 10);
      ctx.fill();
      ctx.strokeStyle = theme.coverShade;
      ctx.lineWidth = 2;
      ctx.strokeRect(w * 0.13 + 8, h * 0.2 + 8, w * 0.74 - 16, h * 0.34 - 16);
      ctx.fillStyle = "#3d5236";
      title(ctx, book.title, family, w / 2, h * 0.37, w * 0.56, 58, 2);
      ctx.fillStyle = foil;
      title(ctx, book.subtitle, family, w / 2, h * 0.68, w * 0.7, 24, 3);
      flower(ctx, w * 0.22, h * 0.84, 34, "#f3ead2", "#c49a4a", 0.3);
      flower(ctx, w * 0.36, h * 0.9, 22, "#e6b7aa", "#c49a4a", 1.1);
      flower(ctx, w * 0.82, h * 0.1, 26, "#f3ead2", "#c49a4a", 0.8);
      flower(ctx, w * 0.74, h * 0.84, 28, "#e6b7aa", "#f3ead2", 0.1);
      break;
    }
    case "map": {
      ctx.save();
      ctx.strokeStyle = theme.coverShade;
      ctx.lineWidth = 1.4;
      for (let x = 56; x < w; x += 56) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.quadraticCurveTo(x + 16, h / 2, x, h);
        ctx.stroke();
      }
      for (let y = 70; y < h; y += 70) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.quadraticCurveTo(w / 2, y + 14, w, y);
        ctx.stroke();
      }
      ctx.restore();
      // a dotted route
      ctx.save();
      ctx.setLineDash([3, 9]);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w * 0.1, h * 0.86);
      ctx.bezierCurveTo(w * 0.3, h * 0.62, w * 0.62, h * 0.9, w * 0.9, h * 0.58);
      ctx.stroke();
      ctx.restore();
      frame(ctx, w, h, 24, foil, 2.5);
      // brass corner mounts
      for (const [x, y, sx, sy] of [
        [14, 14, 1, 1],
        [w - 14, 14, -1, 1],
        [14, h - 14, 1, -1],
        [w - 14, h - 14, -1, -1],
      ]) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + sx * 62, y);
        ctx.lineTo(x, y + sy * 62);
        ctx.closePath();
        ctx.fill();
      }
      title(ctx, book.title, family, w / 2, h * 0.33, w * 0.66, 58);
      // compass rose
      ctx.save();
      ctx.translate(w / 2, h * 0.72);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 40, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -56);
        ctx.lineTo(9, -9);
        ctx.lineTo(-9, -9);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      break;
    }
    case "stars": {
      const rand = seededRandom(9);
      for (let i = 0; i < 16; i++) star4(ctx, 30 + rand() * (w - 60), 30 + rand() * (h - 60), 5 + rand() * 9);
      frame(ctx, w, h, 30, theme.coverShade, 2);
      ctx.fillStyle = "#f6edd6";
      ctx.beginPath();
      ctx.roundRect(w * 0.16, h * 0.3, w * 0.68, h * 0.3, 8);
      ctx.fill();
      ctx.fillStyle = "#8a6420";
      title(ctx, book.title, family, w / 2, h * 0.45, w * 0.56, 80, 2);
      ctx.fillStyle = foil;
      title(ctx, book.subtitle, family, w / 2, h * 0.74, w * 0.66, 22, 3);
      break;
    }
    case "constellation": {
      const rand = seededRandom(5);
      ctx.globalAlpha = 0.7;
      for (let i = 0; i < 40; i++) ctx.fillRect(rand() * w, rand() * h, 1.6, 1.6);
      ctx.globalAlpha = 1;
      const pts: [number, number][] = [
        [0.2, 0.16],
        [0.34, 0.1],
        [0.5, 0.17],
        [0.46, 0.28],
        [0.64, 0.22],
      ];
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * w, y * h) : ctx.moveTo(x * w, y * h)));
      ctx.stroke();
      ctx.globalAlpha = 1;
      for (const [x, y] of pts) star4(ctx, x * w, y * h, 8);
      // crescent
      ctx.beginPath();
      ctx.arc(w * 0.78, h * 0.2, 30, 0, Math.PI * 2);
      ctx.arc(w * 0.78 + 14, h * 0.2 - 8, 26, 0, Math.PI * 2, true);
      ctx.fill("evenodd");
      frame(ctx, w, h, 26, foil, 2);
      title(ctx, book.title, family, w / 2, h * 0.58, w * 0.64, 62);
      ctx.globalAlpha = 0.85;
      title(ctx, book.subtitle, family, w / 2, h * 0.8, w * 0.6, 22, 3);
      ctx.globalAlpha = 1;
      break;
    }
  }

  // hinge groove along the spine edge
  const groove = ctx.createLinearGradient(0, 0, 34, 0);
  groove.addColorStop(0, "rgba(0,0,0,0.38)");
  groove.addColorStop(0.55, "rgba(0,0,0,0.06)");
  groove.addColorStop(1, "rgba(255,255,255,0.06)");
  ctx.fillStyle = groove;
  ctx.fillRect(0, 0, 34, h);
}

// ---------- the spine ----------

function drawSpine(ctx: Ctx, w: number, h: number, book: Book, theme: BookTheme, family: string) {
  cloth(ctx, w, h, theme, book.title.length * 17);
  ctx.fillStyle = theme.foil;
  for (const y of [h * 0.05, h * 0.065, h * 0.935, h * 0.95]) ctx.fillRect(w * 0.1, y, w * 0.8, 2);
  star4(ctx, w / 2, h * 0.88, w * 0.2);

  // reads top to bottom, as English spines do
  ctx.save();
  ctx.translate(w / 2, h * 0.47);
  ctx.rotate(Math.PI / 2);
  title(ctx, book.title, family, 0, 0, h * 0.62, w * 0.5, 1);
  ctx.restore();
}

export interface BookTextures {
  cover: CanvasTexture;
  spine: CanvasTexture;
  /** Draw (again) with the page's serif. Call once the font has loaded. */
  redraw: (family: string) => void;
  dispose: () => void;
}

/** A book's cover and spine, painted from its data. The paint is cheap, so it is simply redone. */
export function createBookTextures(book: Book, theme: BookTheme): BookTextures {
  const cover = makeCanvas(COVER_PX, Math.round((COVER_PX * theme.height) / BOOK_WIDTH));
  const spine = makeCanvas(Math.round(theme.thickness * SPINE_PX_PER_M), Math.round(theme.height * SPINE_PX_PER_M));
  const coverTex = toTexture(cover.canvas);
  const spineTex = toTexture(spine.canvas);

  const redraw = (family: string) => {
    drawCover(cover.ctx, cover.canvas.width, cover.canvas.height, book, theme, family);
    drawSpine(spine.ctx, spine.canvas.width, spine.canvas.height, book, theme, family);
    coverTex.needsUpdate = true;
    spineTex.needsUpdate = true;
  };
  redraw(serifFamily());

  return {
    cover: coverTex,
    spine: spineTex,
    redraw,
    dispose: () => {
      coverTex.dispose();
      spineTex.dispose();
    },
  };
}

/**
 * Fine lines, like the cut edge of a block of pages. A box maps `u` along the book's
 * thickness on its ends and `v` along it on its head and tail, so the two need lines
 * running in different directions.
 */
export function createEdgeTexture(linesAlongU: boolean) {
  const { canvas, ctx } = makeCanvas(linesAlongU ? 256 : 64, linesAlongU ? 64 : 256);
  ctx.fillStyle = "#eadfc3";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const rand = seededRandom(33);
  for (let i = 0; i < 256; i += 2) {
    ctx.fillStyle = `rgba(110,85,50,${0.1 + rand() * 0.16})`;
    if (linesAlongU) ctx.fillRect(i, 0, 1, 64);
    else ctx.fillRect(0, i, 64, 1);
  }
  return toTexture(canvas);
}

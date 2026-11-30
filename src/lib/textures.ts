import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import { palette } from "./palette";

/** Small deterministic PRNG so procedural details are stable between renders. */
export function seededRandom(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return { canvas, ctx };
}

function finish(canvas: HTMLCanvasElement) {
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Warm wooden floor planks. One 512px canvas, tiled. */
export function createFloorTexture() {
  const { canvas, ctx } = makeCanvas(512, 512);
  const rand = seededRandom(7);
  const rows = 8;
  const rowH = 512 / rows;
  const tones = ["#6a4630", "#714b33", "#654229", "#77513a", "#5f3f2a"];

  for (let r = 0; r < rows; r++) {
    let x = -rand() * 200;
    while (x < 512) {
      const len = 160 + rand() * 180;
      ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
      ctx.fillRect(x, r * rowH, len, rowH);
      // faint grain
      ctx.globalAlpha = 0.08;
      for (let g = 0; g < 6; g++) {
        ctx.fillStyle = rand() > 0.5 ? "#2b1a10" : "#a37552";
        ctx.fillRect(x, r * rowH + rand() * rowH, len, 1);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = "rgba(20,10,5,0.55)";
      ctx.fillRect(x, r * rowH, 2, rowH);
      x += len;
    }
    ctx.fillStyle = "rgba(20,10,5,0.6)";
    ctx.fillRect(0, r * rowH, 512, 2);
  }

  const tex = finish(canvas);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(3, 2.5);
  return tex;
}

/** Placeholder "photograph": a soft, painterly gradient with a sun / bokeh hint. */
export function createPhotoTexture(seed: number) {
  const { canvas, ctx } = makeCanvas(128, 160);
  const rand = seededRandom(seed);
  const sets: [string, string, string][] = [
    [palette.sage, palette.cream, palette.emerald],
    ["#d7b48d", palette.rose, palette.navy],
    [palette.navy, palette.moon, palette.cream],
    [palette.cream, palette.mustard, palette.walnut],
    [palette.emerald, palette.sage, palette.paper],
  ];
  const [a, b, c] = sets[seed % sets.length];
  const g = ctx.createLinearGradient(0, 0, 0, 160);
  g.addColorStop(0, a);
  g.addColorStop(0.6, b);
  g.addColorStop(1, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 160);

  const sx = 20 + rand() * 88;
  const sy = 30 + rand() * 60;
  const sun = ctx.createRadialGradient(sx, sy, 0, sx, sy, 40);
  sun.addColorStop(0, "rgba(255,244,220,0.85)");
  sun.addColorStop(1, "rgba(255,244,220,0)");
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 128, 160);

  // soft horizon silhouettes to suggest a scene
  ctx.fillStyle = "rgba(16,24,41,0.35)";
  ctx.beginPath();
  ctx.moveTo(0, 160);
  for (let x = 0; x <= 128; x += 16) ctx.lineTo(x, 110 + rand() * 25);
  ctx.lineTo(128, 160);
  ctx.fill();
  return finish(canvas);
}

/** A handwritten-looking page: faint ruled lines with scribbled "words". */
export function createLetterTexture() {
  const { canvas, ctx } = makeCanvas(256, 340);
  ctx.fillStyle = palette.paper;
  ctx.fillRect(0, 0, 256, 340);
  const rand = seededRandom(3);
  ctx.strokeStyle = "rgba(40,50,80,0.55)";
  ctx.lineWidth = 1.6;
  for (let y = 46; y < 300; y += 22) {
    let x = 26;
    const end = y > 270 ? 140 : 230;
    while (x < end) {
      const w = 12 + rand() * 30;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let i = 0; i <= w; i += 4) ctx.lineTo(x + i, y - Math.sin(i * 0.9 + rand()) * 2.4);
      ctx.stroke();
      x += w + 7;
    }
  }
  return finish(canvas);
}

/** Cream paper with a faint fibre grain. */
export function createPaperTexture() {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = "#f6eedd";
  ctx.fillRect(0, 0, 256, 256);
  const rand = seededRandom(17);
  for (let i = 0; i < 900; i++) {
    ctx.strokeStyle = rand() > 0.5 ? "rgba(140,105,60,0.10)" : "rgba(255,255,255,0.22)";
    const x = rand() * 256;
    const y = rand() * 256;
    const a = rand() * Math.PI;
    const l = 2 + rand() * 7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
  return finish(canvas);
}

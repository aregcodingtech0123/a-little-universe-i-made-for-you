"use client";

import { useLayoutEffect, useRef } from "react";
import { PIXEL_PALETTE } from "@/lib/computer/pixelCorverde";

/** Paints palette-indexed rows ("." is transparent) at (x, y), one fillRect per pixel. */
export function drawRows(
  ctx: CanvasRenderingContext2D,
  rows: readonly string[],
  x: number,
  y: number,
  options: { flip?: boolean } = {},
) {
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const key = row[c];
      if (key === ".") continue;
      ctx.fillStyle = PIXEL_PALETTE[key] ?? "#ff00ff";
      const col = options.flip ? row.length - 1 - c : c;
      ctx.fillRect(x + col, y + r, 1, 1);
    }
  });
}

interface PixelSpriteProps {
  rows: readonly string[];
  /** Whole-number zoom: one sprite pixel is `scale` CSS pixels. */
  scale: number;
  className?: string;
}

/** A static pixel picture on a tiny canvas, scaled up with crisp edges. Decorative. */
export function PixelSprite({ rows, scale, className }: PixelSpriteProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const width = rows[0]?.length ?? 0;
  const height = rows.length;

  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    drawRows(ctx, rows, 0, 0);
  }, [rows, width, height]);

  return (
    <canvas
      ref={ref}
      className={className}
      width={width}
      height={height}
      style={{ width: width * scale, height: height * scale, imageRendering: "pixelated" }}
      aria-hidden
    />
  );
}

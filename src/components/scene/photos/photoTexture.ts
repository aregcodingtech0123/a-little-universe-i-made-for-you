import { useEffect, useMemo, useState } from "react";
import { CanvasTexture, SRGBColorSpace, type Texture } from "three";
import type { WallPhoto } from "@/lib/photoWall";
import { createPlaceholderPhoto } from "./placeholderPhoto";

/** Largest side, in px, of a photograph's texture: smaller on phones and tablets (coarse pointers). */
const TEXTURE_PX = { fine: 768, coarse: 512 };

function texturePx() {
  const coarse = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
  return coarse ? TEXTURE_PX.coarse : TEXTURE_PX.fine;
}

/**
 * Crop a loaded picture to a square, never stretching it, and paint it at a bounded size.
 * Drawing through a canvas also applies the file's own orientation (EXIF), so a portrait
 * phone photo comes out upright. `focal` says which part to keep when the picture is not square.
 */
function cropToSquare(img: HTMLImageElement, focal: readonly [number, number]) {
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const out = Math.max(2, Math.min(texturePx(), side));
  const canvas = document.createElement("canvas");
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  const fx = Math.min(1, Math.max(0, focal[0]));
  const fy = Math.min(1, Math.max(0, focal[1]));
  ctx.drawImage(img, (img.naturalWidth - side) * fx, (img.naturalHeight - side) * fy, side, side, 0, 0, out, out);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * The picture for one photograph. It starts as the painted placeholder and becomes the real
 * image once that has loaded; a missing or failing file simply keeps the placeholder. Textures
 * are disposed when the photograph goes or its path changes, and a result that arrives after
 * that is ignored.
 */
export function usePhotoTexture(photo: WallPhoto, index: number): Texture {
  const placeholder = useMemo(
    () => createPlaceholderPhoto(photo.placeholder ?? "hills", index + 1),
    [photo.placeholder, index],
  );
  useEffect(() => () => placeholder.dispose(), [placeholder]);

  const [loaded, setLoaded] = useState<{ path: string; texture: CanvasTexture } | null>(null);
  const fx = photo.focal?.[0] ?? 0.5;
  const fy = photo.focal?.[1] ?? 0.5;

  useEffect(() => {
    const path = photo.image;
    if (!path) return;
    let alive = true;
    let made: CanvasTexture | null = null;
    const img = new Image();
    img.decoding = "async";
    img.src = path;
    img.decode().then(
      () => {
        if (!alive) return;
        made = cropToSquare(img, [fx, fy]);
        setLoaded({ path, texture: made });
      },
      () => {
        /* a missing or unreadable file: the placeholder stays */
      },
    );
    return () => {
      alive = false;
      made?.dispose();
    };
  }, [photo.image, fx, fy]);

  return loaded && loaded.path === photo.image ? loaded.texture : placeholder;
}

/** A soft dark blob, stretched under a Polaroid to read as its shadow on the wall. */
export function createContactShadowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  g.addColorStop(0, "rgba(0,0,0,0.9)");
  g.addColorStop(0.55, "rgba(0,0,0,0.45)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

import { Vector3 } from "three";
import { resolvePose } from "@/components/scene/cameraPose";
import { HOTSPOTS } from "@/lib/hotspots";
import { projectWorldPoint } from "@/lib/hitVolumes/projection";
import type { Rect } from "@/lib/readerLayout";
import { computerScreenCorners } from "./placement";

/** Smallest window the interface is designed for, in CSS px. */
export const COMPUTER_WINDOW_MIN = { width: 280, height: 210 } as const;
/** Room kept clear at the viewport edge, in CSS px. */
const EDGE = 8;
/** How far the window overlaps the glass's dark bezel, in CSS px, so a hairline of misalignment never shows. */
const BLEED = 3;

/**
 * Where the computer's window sits on screen, in CSS px: exactly over the monitor's glass as the
 * camera frames it (the same pose `CameraRig` settles on), so the interface looks like it is on
 * the monitor. The 3D side moves the camera; this side only reads where the glass ended up.
 * It is meant for a resting camera: the room stops its pointer parallax while the screen is on.
 */
export function computerWindowRect(width: number, height: number): Rect {
  const pose = resolvePose(HOTSPOTS.computer.view, width, height, "screen");
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const corner of computerScreenCorners()) {
    const p = projectWorldPoint(pose, width, height, new Vector3(...corner));
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  minX -= BLEED;
  minY -= BLEED;
  maxX += BLEED;
  maxY += BLEED;

  // Tiny viewports: grow around the centre rather than become unusable.
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  let w = Math.max(maxX - minX, Math.min(COMPUTER_WINDOW_MIN.width, width - EDGE * 2));
  let h = Math.max(maxY - minY, Math.min(COMPUTER_WINDOW_MIN.height, height - EDGE * 2));
  w = Math.min(w, width - EDGE * 2);
  h = Math.min(h, height - EDGE * 2);
  const x = Math.min(width - EDGE - w, Math.max(EDGE, cx - w / 2));
  const y = Math.min(height - EDGE - h, Math.max(EDGE, cy - h / 2));
  return { x, y, width: w, height: h };
}

/** Base font size for the window's interior (everything inside is in `em`), in CSS px. */
export function computerWindowFontSize(rect: Rect): number {
  return Math.max(11, Math.min(22, Math.round(rect.width / 44)));
}

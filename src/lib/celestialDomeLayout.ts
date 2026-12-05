import type { Rect } from "./readerLayout";
import { isPhonePortrait } from "./viewportTier";

const PANEL_MIN = 340;
const PANEL_MAX = 400;
const PANEL_VW = 0.38;
const PANEL_MAX_VH = 0.65;

/** Desktop left gutter reserved for the message; keep in sync with `uiInsets` dome branch. */
export function celestialDomePanelInset(width: number, height: number): number {
  if (height >= width) return 0;
  return Math.min(PANEL_MAX, Math.max(PANEL_MIN, width * PANEL_VW)) + 24;
}

/** Screen rectangle for the dome note while the dome camera focus is active. */
export function celestialDomeNoteRect(width: number, height: number): Rect {
  const portrait = height >= width;
  const phone = isPhonePortrait(width, height);
  const margin = phone ? 16 : 20;
  const top = portrait ? (phone ? 96 : 88) : 28;

  if (!portrait) {
    const panelW = Math.min(PANEL_MAX, Math.max(PANEL_MIN, width * PANEL_VW));
    const maxH = Math.min(height * PANEL_MAX_VH, 380);
    const h = Math.min(maxH, Math.max(220, Math.round(panelW * 0.92)));
    const y = top + Math.max(0, (height - top - 28 - h) / 2);
    return { x: margin, y, width: panelW, height: h };
  }

  const sheetH = Math.min(height * PANEL_MAX_VH, phone ? Math.min(220, height * 0.34) : Math.min(260, height * 0.36));
  const w = Math.min(420, width - margin * 2);
  const h = Math.max(phone ? 160 : 180, sheetH);
  const y = height - h - (phone ? 14 : 18);
  return { x: (width - w) / 2, y, width: w, height: h };
}
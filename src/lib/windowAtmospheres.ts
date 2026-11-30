/**
 * Window exterior atmospheres. Presentation lives in `components/ui/window/` and
 * `components/scene/window/`; only edit labels/order here.
 */

export type WindowAtmosphereId = "snowy" | "rainy" | "sunset" | "starry";

export const DEFAULT_WINDOW_ATMOSPHERE: WindowAtmosphereId = "snowy";

export interface WindowAtmosphere {
  id: WindowAtmosphereId;
  label: string;
}

export const WINDOW_ATMOSPHERES: readonly WindowAtmosphere[] = [
  { id: "snowy", label: "Snowy Night" },
  { id: "rainy", label: "Rainy Night" },
  { id: "sunset", label: "Golden Sunset" },
  { id: "starry", label: "Starry Night" },
];

export const findAtmosphere = (id: WindowAtmosphereId): WindowAtmosphere | undefined =>
  WINDOW_ATMOSPHERES.find((a) => a.id === id);
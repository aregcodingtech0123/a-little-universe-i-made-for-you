import { palette } from "@/lib/palette";
import type { ThemeId } from "./types";

/**
 * Design tokens for a book's look. Used by the 3D model (cover, spine, ribbon,
 * endpaper, size) and by the reader (accent colours), so a book matches itself on
 * the shelf and in the hand. Content never lives here.
 */
export interface BookTheme {
  cover: string;
  /** A slightly darker tone for borders and shading on the cover. */
  coverShade: string;
  /** Gold-foil colour for the title and ornaments. */
  foil: string;
  /** Colour of the bookmark ribbon (3D and in the reader). */
  ribbon: string;
  /** Inside of the cover. */
  endpaper: string;
  /** Accent used on the reader's pages. */
  accent: string;
  /** What is drawn on the cover around the title. */
  decoration: "corners" | "flowers" | "map" | "stars" | "constellation";
  /** Standing height, in metres. */
  height: number;
  /** Spine width (the book's thickness), in metres. */
  thickness: number;
}

export const THEMES: Record<ThemeId, BookTheme> = {
  emerald: {
    cover: palette.emerald,
    coverShade: palette.emeraldDeep,
    foil: "#e0bd7c",
    ribbon: palette.rose,
    endpaper: palette.sageDeep,
    accent: palette.emerald,
    decoration: "corners",
    height: 0.3,
    thickness: 0.07,
  },
  sage: {
    cover: "#8fa383",
    coverShade: "#6e8763",
    foil: "#f1e3bf",
    ribbon: palette.cream,
    endpaper: "#d9c9a4",
    accent: "#4f6a45",
    decoration: "flowers",
    height: 0.28,
    thickness: 0.085,
  },
  navy: {
    cover: "#2b3d63",
    coverShade: palette.navyDeep,
    foil: palette.brass,
    ribbon: palette.mustard,
    endpaper: "#8a6a3f",
    accent: "#2b3d63",
    decoration: "map",
    height: 0.29,
    thickness: 0.065,
  },
  cream: {
    cover: "#e6d6b2",
    coverShade: "#bda877",
    foil: "#a77a2e",
    ribbon: palette.emerald,
    endpaper: palette.sage,
    accent: "#6e8763",
    decoration: "stars",
    height: 0.27,
    thickness: 0.05,
  },
  midnight: {
    cover: "#141d36",
    coverShade: "#0a0f1d",
    foil: "#e8c97e",
    ribbon: palette.brass,
    endpaper: "#26365a",
    accent: "#26365a",
    decoration: "constellation",
    height: 0.31,
    thickness: 0.06,
  },
};

/** Every book's width (cover width = page width), in metres. The page ratio is 1 : 1.38. */
export const BOOK_WIDTH = 0.2;

import { bookLayout } from "../library/layout";
import { envelopeRect, noteRect } from "../drawerLayout";
import { photoRect } from "../photoLayout";
import { readerRect, type Rect } from "../readerLayout";
import { windowNoteRect } from "../windowLayout";
import { HOME_WALL_POSITION, introNudgePosition, introRecessPosition } from "./wallSpots";
import type { CorverdePlace } from "./places";

export type Vec3 = readonly [number, number, number];

/**
 * A safe, hand-placed spot in the room. Each one sits clear of every hotspot's clickable
 * parts, readable surfaces and the window glass, and inside its view's framing in both
 * landscape and portrait (see README → Corverde for how they were checked).
 */
export interface WorldSpot {
  kind: "world";
  /** Body centre when floating; the point it sits on when `perch`. */
  position: Vec3;
  /** Override for portrait screens, where the view frames less width. */
  portrait?: Vec3;
  /** Portrait override of `perch` and `scale`, when the portrait spot is a different kind of place. */
  portraitPerch?: boolean;
  portraitScale?: number;
  /** Sitting on a surface (feet down, wings folded) rather than floating. */
  perch: boolean;
  /** 1 = a body about 9 cm wide. */
  scale: number;
  /** What it looks at while there. */
  look: Vec3 | "camera";
  /** Hidden from view (used only by the first-arrival choreography). */
  hidden?: boolean;
  /**
   * Screen-space offset in px of the invisible touch target relative to the figure, to keep
   * a 44 px target clear of a neighbouring hotspot without moving the figure (see `hitShiftFor`).
   */
  hitShift?: readonly [number, number];
}

/** Which on-screen page a reading spot keeps beside. */
export type PageId = "letter" | "notebook" | "book" | "photo" | "envelope" | "note" | "windowNote";

/**
 * Beside a page that is open on screen: never over it, never over its close button or
 * page marker, and never under the Back control. When no such room exists it stays at
 * `fallback`, where the page's own 3D object already hides it.
 */
export interface PageSpot {
  kind: "page";
  page: PageId;
  /** Distance kept from the page edge, in px. Larger = "steps aside". */
  gap: number;
  fallback: WorldSpot;
}

export type Spot = WorldSpot | PageSpot;

/** The first-visit entrance adds choreographed spots along the wall and toward the camera. */
export type SpotKey = CorverdePlace | "intro.hide" | "intro.recess" | "intro.greet" | "intro.nudge";

const SURFACE = {
  desk: 0.7725,
  heroShelf: 0.8925,
  headboard: 1.22,
  sill: 1.0525,
} as const;

const WORLD = {
  // Floating on the empty wall between the window and the photo wall, above the nightstand.
  // The touch target is nudged left (away from the photo wall's invisible hit box) on coarse pointers.
  home: {
    kind: "world",
    position: HOME_WALL_POSITION,
    perch: false,
    scale: 1.15,
    look: "camera",
    hitShift: [-7.5, 0],
  },
  // First visit: recessed into the wall, unseen until the entrance choreography runs.
  "intro.hide": {
    kind: "world",
    position: introRecessPosition(HOME_WALL_POSITION),
    perch: false,
    scale: 1.15,
    look: "camera",
    hidden: true,
  },
  "intro.recess": {
    kind: "world",
    position: introRecessPosition(HOME_WALL_POSITION),
    perch: false,
    scale: 1.15,
    look: "camera",
  },
  /** Greeting pose: world position resolved each frame toward the overview camera. */
  "intro.greet": {
    kind: "world",
    position: HOME_WALL_POSITION,
    perch: false,
    scale: 1.15,
    look: "camera",
  },
  "intro.nudge": {
    kind: "world",
    position: introNudgePosition(HOME_WALL_POSITION),
    perch: false,
    scale: 1.15,
    look: "camera",
  },
  // The desk's front-left corner, beside the letter and clear of the book stack behind.
  desk: { kind: "world", position: [-1.13, SURFACE.desk, -1.97], perch: true, scale: 1, look: [-0.88, 0.8, -2.11] },
  // The front lip of the library shelf, just right of the five Little Library books. A phone
  // frames little more than the books, so there it hovers in the gap above their tops instead.
  bookshelf: {
    kind: "world",
    position: [-2.67, SURFACE.heroShelf, -1.225],
    perch: true,
    scale: 0.72,
    look: [-2.7, 1.0, -1.0],
    portrait: [-2.69, 1.236, -1.105],
    portraitPerch: false,
    portraitScale: 0.5,
  },
  // The headboard's top edge, in the gap under the middle Polaroid.
  photos: { kind: "world", position: [1.97, SURFACE.headboard, -2.41], perch: true, scale: 0.9, look: [2.1, 1.82, -2.5] },
  // The windowsill's right end, outside the glass, under the curtain's hem.
  window: { kind: "world", position: [0.07, SURFACE.sill, -2.42], perch: true, scale: 0.78, look: [-0.6, 1.62, -2.6] },
  // Waiting just left of the nightstand, at the height of its top. A phone frames the
  // nightstand edge to edge, so there it hovers over the top's back corner, above the candle.
  drawer: {
    kind: "world",
    position: [0.36, 0.62, -2.04],
    portrait: [0.5, 0.7, -2.4],
    perch: false,
    scale: 0.66,
    look: [0.72, 0.45, -2.04],
  },
  // Leaning in over the open drawer's left wall to look inside.
  "drawer.open": {
    kind: "world",
    position: [0.47, 0.66, -1.9],
    portrait: [0.5, 0.67, -2.3],
    perch: false,
    scale: 0.66,
    look: [0.71, 0.42, -1.86],
  },
  // On top of the retro computer's monitor, to one side of its centre, keeping an eye on the screen.
  // Out of the way of the window the screen opens (that lies over the glass, below).
  computer: { kind: "world", position: [-1.8, 1.005, -2.17], perch: true, scale: 0.85, look: "camera" },
} satisfies Record<string, WorldSpot>;

export const SPOTS: Record<SpotKey, Spot> = {
  ...WORLD,
  "desk.letter": { kind: "page", page: "letter", gap: 22, fallback: WORLD.desk },
  "desk.notebook": { kind: "page", page: "notebook", gap: 22, fallback: WORLD.desk },
  "bookshelf.book": { kind: "page", page: "book", gap: 22, fallback: WORLD.bookshelf },
  "photos.held": { kind: "page", page: "photo", gap: 22, fallback: WORLD.photos },
  "window.note": { kind: "page", page: "windowNote", gap: 22, fallback: WORLD.window },
  "drawer.envelope": { kind: "page", page: "envelope", gap: 16, fallback: WORLD["drawer.open"] },
  "drawer.note": { kind: "page", page: "note", gap: 44, fallback: WORLD["drawer.open"] },
  // The lit screen is not a page: Corverde simply stays where it perched while the camera arrived.
  "computer.screen": WORLD.computer,
};

/** The rectangle each page occupies, from the same layout functions the pages use. */
export function pageRect(page: PageId, width: number, height: number): Rect {
  switch (page) {
    case "letter":
    case "notebook":
      return readerRect(page, width, height);
    case "book":
      return bookLayout(width, height).rect;
    case "photo":
      return photoRect(width, height);
    case "envelope":
      return envelopeRect(width, height);
    case "note":
      return noteRect(width, height);
    case "windowNote":
      return windowNoteRect(width, height);
  }
}

/** Corverde's on-screen size beside a page, in px. */
export const pageSpotSize = (width: number, height: number) =>
  Math.round(Math.min(58, Math.max(40, Math.min(width, height) * 0.075)));

/** Space a page's own controls use outside its rectangle, in px (close button, page marker). */
const CLOSE_BUTTON_ROOM = 60;
const MARGIN = 12;

/**
 * Screen point (px) for Corverde's centre beside `rect`, or null when there is no room.
 * Tries, in order: right of the page; above it (left of its close button); below its left
 * corner. Left of the page is never used: the Back control and the notebook's open cover live there.
 */
export function besidePage(
  page: PageId,
  width: number,
  height: number,
  gap: number,
): { x: number; y: number; size: number } | null {
  const rect = pageRect(page, width, height);
  const size = pageSpotSize(width, height);
  const half = size / 2;
  const portrait = height >= width;
  // The window note shares the screen with its panel, which stays on the right.
  const rightLimit = width - MARGIN - (page === "windowNote" && !portrait ? Math.min(360, width * 0.38) + 24 : 0);
  const topLimit = portrait ? 58 : MARGIN;
  const backButton = { x0: 0, x1: 250, y0: 56, y1: 116 };
  const clearOfBack = (x: number, y: number) =>
    x - half > backButton.x1 || x + half < backButton.x0 || y - half > backButton.y1 || y + half < backButton.y0;

  // The notebook and an open book lie as spreads: their cover/left page is left of `rect`.
  const right = rect.x + rect.width + gap + half;
  if (right + half <= rightLimit) {
    const y = Math.min(height - MARGIN - half, Math.max(topLimit + half, rect.y + rect.height * 0.62));
    return { x: right, y, size };
  }

  const above = rect.y - Math.max(10, gap * 0.5) - half;
  const aboveX = Math.min(rightLimit - half, rect.x + rect.width - CLOSE_BUTTON_ROOM - half);
  if (above - half >= topLimit && clearOfBack(aboveX, above)) return { x: aboveX, y: above, size };

  const below = rect.y + rect.height + Math.max(12, gap * 0.5) + half;
  const belowX = rect.x + half + 8;
  if (below + half <= height - MARGIN) return { x: belowX, y: below, size };

  return null;
}

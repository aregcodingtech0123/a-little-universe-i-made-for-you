import { computerScreenCenter, COMPUTER_SCREEN } from "./computer/placement";

export type Vec3 = readonly [number, number, number];

export type HotspotId = "desk" | "bookshelf" | "window" | "photos" | "drawer" | "computer";

/**
 * A camera view is described by *what* to frame rather than a hard-coded
 * camera position. The rig resolves it into a position at runtime so the
 * same framing works on wide desktops and tall phones.
 */
export interface CameraView {
  /** Point the camera looks at. */
  target: Vec3;
  /** Direction from the target towards the camera (normalised at runtime). */
  direction: Vec3;
  /** World-space width (m) that must stay visible around the target. */
  fitWidth: number;
  /** World-space height (m) that must stay visible around the target. */
  fitHeight: number;
  /** Overrides for a separate portrait composition (`fov` applies on tall phones). */
  portrait?: Partial<Pick<CameraView, "target" | "direction" | "fitWidth" | "fitHeight">> & {
    fov?: number;
    /**
     * Overrides for short phones only (600px high or less). `sheetHeight` is the bottom sheet's
     * height in px when it differs from the usual 40% (it mirrors the cap set in
     * Overlay.module.css); `fitHeight` re-frames the subject for the space that leaves.
     */
    short?: { sheetHeight?: number; fitHeight?: number };
  };
}

export interface Hotspot {
  id: HotspotId;
  label: string;
  eyebrow: string;
  description: string;
  view: CameraView;
}

export const HOME_VIEW: CameraView = {
  target: [-0.1, 1.2, -0.75],
  direction: [0.22, 0.17, 1],
  fitWidth: 6.7,
  fitHeight: 3.6,
  // A wide lens close to the open front: floor and ceiling fill the tall frame
  // while the whole width, bookshelf to photo wall, stays visible and tappable.
  portrait: {
    target: [-0.32, 1.4, -1.2],
    direction: [0.02, 0.06, 1],
    fitWidth: 6,
    fov: 82,
    short: { fitHeight: 3.75 },
  },
};

export const HOTSPOTS: Record<HotspotId, Hotspot> = {
  desk: {
    id: "desk",
    label: "Desk",
    eyebrow: "Letters",
    description:
      "A writing desk under the window, with a few things to pick up.",
    view: {
      target: [-0.6, 0.86, -2.15],
      direction: [0.18, 0.95, 1],
      fitWidth: 1.9,
      fitHeight: 1.3,
      // Flatter than on desktop, so fitting the width does not hit the ceiling.
      portrait: { direction: [0.1, 0.6, 1], fitWidth: 1.55 },
    },
  },
  bookshelf: {
    id: "bookshelf",
    label: "Bookshelf",
    eyebrow: "Stories",
    description:
      "Shelves of well-loved books, keepsakes tucked between the spines.",
    // Framed on the middle shelf, where the five Little Library books stand, so each one
    // is big enough to read and to tap. The shelves above and below stay partly in view.
    view: {
      target: [-2.84, 1.06, -1.0],
      direction: [1, 0.12, 0.28],
      fitWidth: 0.95,
      fitHeight: 1.15,
      // On a phone the width is the scarce thing: frame little more than the five books.
      // Short phones: the sheet is 245px (five 44px buttons, no visible heading; see
      // Overlay.module.css) and the books are framed a little tighter to win back their size.
      portrait: { fitWidth: 0.5, fitHeight: 0.55, short: { sheetHeight: 245, fitHeight: 0.5 } },
    },
  },
  window: {
    id: "window",
    label: "Window",
    eyebrow: "Outside",
    description: "Snow on a quiet night beyond the glass.",
    view: {
      target: [-0.6, 1.72, -2.5],
      direction: [0.08, -0.04, 1],
      fitWidth: 1.85,
      fitHeight: 1.75,
      portrait: { fitWidth: 1.75 },
    },
  },
  photos: {
    id: "photos",
    label: "Photo wall",
    eyebrow: "Memories",
    description:
      "Small frames above the bed, strung with warm lights. Each one a moment worth keeping.",
    view: {
      target: [2.08, 1.88, -2.5],
      direction: [-0.18, -0.06, 1],
      fitWidth: 2.15,
      fitHeight: 1.35,
      portrait: { fitWidth: 1.85 },
    },
  },
  drawer: {
    id: "drawer",
    label: "Little drawer",
    eyebrow: "Keepsakes",
    description:
      "A small bedside drawer. Some things are kept close, for no one else to see.",
    view: {
      target: [0.72, 0.5, -2.02],
      direction: [0.28, 0.95, 1],
      fitWidth: 0.95,
      fitHeight: 0.75,
      portrait: { fitWidth: 0.8 },
    },
  },
  computer: {
    id: "computer",
    label: "Computer",
    eyebrow: "A little place",
    description:
      "A small retro computer on a side table by the window. Its screen is glowing, as if it were waiting for you.",
    // Close enough that the monitor's glass fills the free area; the DOM window lies exactly over
    // it (see lib/computer/windowLayout.ts), so the two are framed together.
    view: {
      target: computerScreenCenter(),
      direction: [0, 0.02, 1],
      fitWidth: 0.42,
      fitHeight: 0.3,
      // On a phone the glass takes nearly the whole width (the window is the screen).
      portrait: { fitWidth: COMPUTER_SCREEN.width / 0.935, fitHeight: 0.25 },
    },
  },
};

/**
 * The hotspots the Phase 3 home-overview guards and baselines cover. Keep these five exactly as
 * they are: the camera, visibility and mobile tests iterate this list. The computer is reached
 * from the overview too, through `CHIP_ORDER` and its own tests.
 */
export const HOTSPOT_ORDER: HotspotId[] = [
  "desk",
  "window",
  "photos",
  "drawer",
  "bookshelf",
];

/** The navigation chips on the overview: every hotspot, in reading order. */
export const CHIP_ORDER: HotspotId[] = [...HOTSPOT_ORDER, "computer"];

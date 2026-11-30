/**
 * The photo wall's content and layout, as plain data. Nothing else names an individual
 * photograph: the wall, the numbered buttons and the navigation all build from `PHOTOS`, so
 * adding, removing or replacing a photograph (or its caption, note, size or place on the wall)
 * is an edit to this file only.
 */
export type PhotoId = string;

/** Which painted placeholder to show while a photograph has no `image` (see scene/photos/placeholderPhoto.ts). */
export type PlaceholderMotif = "hills" | "sky" | "flowers" | "city" | "sea" | "window" | "stars" | "tree" | "cup";

export interface WallPhoto {
  id: PhotoId;
  /** Path below `public/`, e.g. "/photos/one.jpg". Leave out to show a painted placeholder. */
  image?: string;
  /**
   * Where to keep in view when the picture is cropped to the square image area, 0 to 1 across
   * and down (default: the centre). Any aspect ratio works; the picture is cropped, never stretched.
   */
  focal?: readonly [number, number];
  /** Describes the picture for screen readers; defaults to the caption. */
  alt?: string;
  /** Short caption on the white strip of the front. */
  caption: string;
  date?: string;
  /** The handwritten note on the back. Each photograph has its own. */
  backNote: string;
  /** Centre on the wall, in metres from the wall's centre (x right, y up). */
  position: readonly [number, number];
  /** Tilt in radians. */
  rotation: number;
  /** Width of the card in metres; the height follows the Polaroid ratio. */
  size: number;
  border?: "cream" | "white" | "sage" | "green";
  fastener?: "tape" | "pin";
  placeholder?: PlaceholderMotif;
}

/** Placeholder content only. Every caption, date and note is marked as such; nothing here is a real memory. */
const note = (n: number) => `Placeholder note for photograph ${n}. Replace this with a few handwritten words.`;

const LONG_NOTE = [
  note(9),
  "This one is long on purpose, so that a longer note shows how the writing scrolls inside the back of the card instead of running off it.",
  "Placeholder line two. Placeholder line three. Placeholder line four, still only a placeholder.",
  "Placeholder line five, and a sixth for good measure, so there is plenty to scroll through.",
].join(" ");

/** Nine photographs in three loose rows, with room between them (checked: no two overlap). */
export const PHOTOS: readonly WallPhoto[] = [
  { id: "p1", caption: "Placeholder caption 1", date: "Placeholder date", backNote: note(1), position: [-0.66, 0.31], rotation: -0.05, size: 0.22, border: "cream", fastener: "tape", placeholder: "hills" },
  { id: "p2", caption: "Placeholder caption 2", backNote: note(2), position: [-0.22, 0.33], rotation: 0.03, size: 0.26, border: "white", fastener: "pin", placeholder: "sky" },
  { id: "p3", caption: "Placeholder caption 3", date: "Placeholder date", backNote: note(3), position: [0.22, 0.3], rotation: -0.04, size: 0.24, border: "sage", fastener: "tape", placeholder: "flowers" },
  { id: "p4", caption: "Placeholder caption 4", backNote: note(4), position: [0.66, 0.32], rotation: 0.05, size: 0.22, border: "cream", fastener: "pin", placeholder: "city" },
  { id: "p5", caption: "Placeholder caption 5", date: "Placeholder date", backNote: note(5), position: [-0.46, -0.04], rotation: 0.04, size: 0.28, border: "green", fastener: "tape", placeholder: "sea" },
  { id: "p6", caption: "Placeholder caption 6", backNote: note(6), position: [0.02, -0.06], rotation: -0.03, size: 0.3, border: "white", fastener: "pin", placeholder: "window" },
  { id: "p7", caption: "Placeholder caption 7", date: "Placeholder date", backNote: note(7), position: [0.5, -0.03], rotation: 0.05, size: 0.26, border: "cream", fastener: "tape", placeholder: "stars" },
  { id: "p8", caption: "Placeholder caption 8", backNote: note(8), position: [-0.62, -0.4], rotation: -0.04, size: 0.24, border: "sage", fastener: "pin", placeholder: "tree" },
  { id: "p9", caption: "Placeholder caption 9", date: "Placeholder date", backNote: LONG_NOTE, position: [0.4, -0.41], rotation: 0.03, size: 0.28, border: "cream", fastener: "tape", placeholder: "cup" },
];

export const findPhoto = (id: PhotoId): WallPhoto | undefined => PHOTOS.find((p) => p.id === id);

/** The Polaroid's proportions, shared by the 3D card and the text laid over it. All are fractions of the card's width. */
export const POLAROID = {
  /** Card height / width. */
  ratio: 1.2,
  /** Margin around the picture on the top and sides. */
  inset: 0.07,
  /** The picture is a square of this side. */
  image: 0.86,
} as const;

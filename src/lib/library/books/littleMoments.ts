import type { Book } from "../types";

/**
 * Placeholder scrapbook. Nothing here describes a real memory: every photograph is an
 * empty frame until you set `image`, and every caption and date is a marked placeholder.
 * `back` is the short note on the reverse of each Polaroid.
 */
const photo = (n: number) => ({
  caption: `Placeholder caption ${n}`,
  date: "Placeholder date",
  back: "Placeholder note for the back of this photograph.",
});

export const littleMoments: Book = {
  id: "little-moments",
  title: "Moments to Remember",
  subtitle: "Little moments, slowly becoming memories.",
  theme: "sage",
  pages: [
    { kind: "memories", polaroids: [photo(1)], note: "Placeholder page note" },
    { kind: "memories", polaroids: [photo(2), photo(3)] },
    { kind: "memories", polaroids: [photo(4)], note: "Placeholder page note", insert: "pressed-flower" },
    { kind: "memories", polaroids: [photo(5), photo(6)] },
  ],
  inserts: [
    {
      id: "pressed-flower",
      kind: "flower",
      label: "A pressed flower",
      title: "A pressed flower",
      paragraphs: ["Placeholder text for a note that goes with the flower.", "Replace it with a line or two."],
    },
  ],
};

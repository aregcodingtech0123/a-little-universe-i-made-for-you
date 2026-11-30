import type { Book } from "../types";

/**
 * Generic placeholder destinations: possibilities, not plans. Replace the titles,
 * descriptions and notes, and set `image` to a file under `public/library/places/`.
 */
const description = "Placeholder description of a generic place. Replace it with somewhere worth wondering about.";
const why = "Placeholder: a reason this might be a nice place to discover.";

export const placesWeCouldVisit: Book = {
  id: "places",
  title: "Places We Could Visit",
  subtitle: "A few possibilities, no promises",
  theme: "navy",
  pages: [
    { kind: "place", title: "A seaside town", description, why, stamp: "Placeholder · coast" },
    { kind: "place", title: "A mountain village", description, why, stamp: "Placeholder · hills" },
    { kind: "place", title: "A lantern-lit old city", description, why, stamp: "Placeholder · city" },
    { kind: "place", title: "A quiet lakeside", description, why, stamp: "Placeholder · water" },
    { kind: "place", title: "A countryside in bloom", description, why, stamp: "Placeholder · fields" },
  ],
};

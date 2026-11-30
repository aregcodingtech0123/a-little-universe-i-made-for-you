import type { Book } from "../types";

/**
 * Placeholder observations only — nothing here claims a real memory. One page holds a
 * small clickable heart with a hidden note (`insert`); change `glyph` to "star" for a star instead.
 */
const smile = "Placeholder: a sweet or funny little thing that might bring a smile.";

export const thingsThatMakeMeSmile: Book = {
  id: "things-that-make-me-smile",
  title: "Things That Make Me Smile",
  subtitle: "Little things, thoughts and moments that bring a smile.",
  theme: "cream",
  pages: [
    {
      kind: "observation",
      heading: "A small surprise",
      text: "Sometimes the nicest part of a day is something no one planned.",
      ornament: "sparkle",
    },
    { kind: "observation", heading: "Placeholder · a gentle compliment", text: smile, ornament: "heart" },
    { kind: "observation", heading: "Placeholder · a silly detail", text: smile },
    { kind: "observation", heading: "Placeholder · a lovely ordinary thing", text: smile, ornament: "sun" },
    { kind: "observation", heading: "Placeholder · a warm thought", text: smile, ornament: "cup" },
    { kind: "observation", heading: "Placeholder · something unexpectedly kind", text: smile, ornament: "flower" },
    {
      kind: "observation",
      heading: "Placeholder · one more little joy",
      text: "Placeholder: the last page. Something small is waiting in the corner.",
      ornament: "star",
      insert: "hidden-heart",
    },
  ],
  inserts: [
    {
      id: "hidden-heart",
      kind: "secret",
      glyph: "heart",
      label: "A small heart on the page",
      title: "A small hidden message",
      paragraphs: [
        "Placeholder text for a cheerful hidden note.",
        "Replace it with a line or two that makes someone smile.",
      ],
    },
  ],
};